import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.inbound.api.v1.schema.auth_schema import GoogleUser
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService, NotLoggedInError
from shared.auth.adapter.outbound.repositories.auth_repository import AuthRepository, RosterMember, RosterUnavailableError
from spokes.team.member.adapter.outbound.repositories.supabase_member_repository import SupabaseMemberRepository
from spokes.team.member.domain.entities.member_entity import MemberEntity

# 사무실·공용 라운지 입장 판단과 관리자 API 잠금 테스트. 가짜 계정만 쓰고, 실제 Supabase와 메일에는 닿지 않는다.
ADMIN_EMAIL = "admin@example.com"
TEAMS = {"team3@example.com": "3팀", "team1@example.com": "1팀", "new@example.com": "3팀"}
PASSWORD_UNSET = "new@example.com"
OUTSIDER = "outsider@example.com"

client = TestClient(app)


@pytest.fixture(autouse=True)
def fake_accounts(monkeypatch):
    async def find_member(self, email):
        team = TEAMS.get(email)
        return RosterMember(id=1, name="tester", email=email, team=team, role="타로") if team else None

    async def no_network(self, *args, **kwargs):
        raise AssertionError("external request is not allowed in tests")

    monkeypatch.setenv("ADMIN_EMAIL", ADMIN_EMAIL)
    monkeypatch.delenv("ADMIN_MEMBER_EMAIL", raising=False)
    monkeypatch.setattr(AuthRepository, "find_member", find_member)
    monkeypatch.setattr(httpx.AsyncClient, "send", no_network)


def log_in(monkeypatch, email):
    async def fake_session(self, access_token, refresh_token):
        if email is None:
            raise NotLoggedInError()
        user = GoogleUser(name="tester", email=email, email_verified=True, user_id="u1", password_set=email != PASSWORD_UNSET)
        return user, "token", None

    monkeypatch.setattr(GoogleAuthService, "get_current_session", fake_session)


@pytest.mark.parametrize(
    "team,is_admin,allowed",
    [("", True, True), ("3팀", False, True), (" 3팀 ", False, True), ("1팀", False, False), ("13팀", False, False), ("", False, False)],
)
def test_office_rule(team, is_admin, allowed):
    assert MemberEntity.can_enter_office(team, is_admin, password_set=True) is allowed
    assert MemberEntity.can_enter_office(team, is_admin, password_set=False) is False


@pytest.mark.parametrize("in_roster,is_admin,allowed", [(False, True, True), (True, False, True), (False, False, False)])
def test_lounge_rule(in_roster, is_admin, allowed):
    assert MemberEntity.can_enter_lounge(in_roster, is_admin, password_set=True) is allowed
    assert MemberEntity.can_enter_lounge(in_roster, is_admin, password_set=False) is False


@pytest.mark.parametrize(
    "email,can_enter_office,can_enter_lounge,password_set",
    [
        (ADMIN_EMAIL, True, True, True),
        ("team3@example.com", True, True, True),
        ("team1@example.com", False, True, True),
        (PASSWORD_UNSET, False, False, False),
    ],
)
def test_profile_tells_access(monkeypatch, email, can_enter_office, can_enter_lounge, password_set):
    log_in(monkeypatch, email)
    response = client.get("/members/me")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"name", "team", "role", "is_admin", "password_set", "can_enter_office", "can_enter_lounge"}
    assert body["can_enter_office"] is can_enter_office
    assert body["can_enter_lounge"] is can_enter_lounge
    assert body["password_set"] is password_set
    assert body["is_admin"] is (email == ADMIN_EMAIL)


# 관리자 이름은 ADMIN_MEMBER_EMAIL로 명단에서 찾는다. 설정이 없거나, 명단에 없거나, 명단을 못 읽으면 로그인 계정 이름을 쓴다.
@pytest.mark.parametrize(
    "member_email,roster_down,name",
    [
        ("team3@example.com", False, "roster name"),
        ("", False, "tester"),
        (OUTSIDER, False, "tester"),
        ("team3@example.com", True, "tester"),
    ],
)
def test_admin_name_comes_from_roster(monkeypatch, member_email, roster_down, name):
    async def find_member(self, email):
        if roster_down:
            raise RosterUnavailableError("down")
        return RosterMember(id=1, name="roster name", email=email, team="3팀", role="") if email in TEAMS else None

    monkeypatch.setenv("ADMIN_MEMBER_EMAIL", member_email)
    monkeypatch.setattr(AuthRepository, "find_member", find_member)
    log_in(monkeypatch, ADMIN_EMAIL)
    response = client.get("/members/me")
    assert response.status_code == 200
    assert response.json()["name"] == name
    assert response.json()["is_admin"] is True


# ADMIN_MEMBER_EMAIL 계정으로 로그인해도 관리자가 되지 않는다. 팀도 명단의 team만 따른다.
@pytest.mark.parametrize("email,can_enter_office", [("team3@example.com", True), ("team1@example.com", False)])
def test_admin_member_email_gives_no_access(monkeypatch, email, can_enter_office):
    monkeypatch.setenv("ADMIN_MEMBER_EMAIL", email)
    log_in(monkeypatch, email)
    body = client.get("/members/me").json()
    assert body["is_admin"] is False
    assert body["can_enter_office"] is can_enter_office
    assert client.get("/mails?folder=inbox").status_code == 403
    assert client.post("/send-email", json={}).status_code == 403


@pytest.mark.parametrize("email,status_code", [(None, 401), (OUTSIDER, 403)])
def test_profile_is_closed_to_others(monkeypatch, email, status_code):
    log_in(monkeypatch, email)
    response = client.get("/members/me")
    assert response.status_code == status_code
    assert set(response.json()) == {"detail"}


# 주소록은 사무실에 들어갈 수 있는 사람만 본다. 막힌 사람은 명단을 읽는 단계까지 가지 않는다.
@pytest.mark.parametrize(
    "email,status_code",
    [(ADMIN_EMAIL, 200), ("team3@example.com", 200), ("team1@example.com", 403), (PASSWORD_UNSET, 403), (OUTSIDER, 403), (None, 401)],
)
def test_address_book_follows_office_rule(monkeypatch, email, status_code):
    reads = []

    async def list_entries(self):
        reads.append(True)
        return []

    monkeypatch.setattr(SupabaseMemberRepository, "list_entries", list_entries)
    log_in(monkeypatch, email)
    response = client.get("/address-book")
    assert response.status_code == status_code
    assert reads == ([True] if status_code == 200 else [])
    if status_code != 200:
        assert set(response.json()) == {"detail"}


# 사무실에 들어갈 수 있어도 관리자용 API는 열리지 않는다.
@pytest.mark.parametrize(
    "email,status_code",
    [(None, 401), ("team3@example.com", 403), ("team1@example.com", 403), (PASSWORD_UNSET, 403), (OUTSIDER, 403)],
)
@pytest.mark.parametrize(
    "method,path",
    [("GET", "/mails?folder=inbox"), ("POST", "/send-email"), ("POST", "/address-book"), ("DELETE", "/address-book/1"), ("POST", "/feature/rows")],
)
def test_admin_api_stays_admin_only(monkeypatch, email, status_code, method, path):
    log_in(monkeypatch, email)
    response = client.request(method, path, json=None if method in ("GET", "DELETE") else {})
    assert response.status_code == status_code
    assert set(response.json()) == {"detail"}


# 구글 로그인이 끝나면 관리자는 관리자 페이지로, 명단 회원은 역할을 고르는 오피스로 간다. (오피스에 못 들어가는 회원은 화면이 메인 화면으로 보낸다)
@pytest.mark.parametrize("is_admin,path", [(True, "/admin"), (False, "/office/roles")])
def test_google_login_destination(is_admin, path):
    assert GoogleAuthService().login_result_url(None, is_admin).endswith(path)
