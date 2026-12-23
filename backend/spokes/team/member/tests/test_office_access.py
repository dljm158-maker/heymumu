import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.inbound.api.v1.schema.auth_schema import GoogleUser
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService, NotLoggedInError
from shared.auth.adapter.outbound.repositories.auth_repository import AuthRepository, RosterMember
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
    assert MemberEntity.can_enter_office(team, is_admin) is allowed


@pytest.mark.parametrize(
    "email,can_enter_office,password_set",
    [(ADMIN_EMAIL, True, True), ("team3@example.com", True, True), ("team1@example.com", False, True), (PASSWORD_UNSET, True, False)],
)
def test_profile_tells_office_access(monkeypatch, email, can_enter_office, password_set):
    log_in(monkeypatch, email)
    response = client.get("/members/me")
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"name", "team", "role", "is_admin", "password_set", "can_enter_office"}
    assert body["can_enter_office"] is can_enter_office
    assert body["password_set"] is password_set
    assert body["is_admin"] is (email == ADMIN_EMAIL)


@pytest.mark.parametrize("email,status_code", [(None, 401), (OUTSIDER, 403)])
def test_profile_is_closed_to_others(monkeypatch, email, status_code):
    log_in(monkeypatch, email)
    response = client.get("/members/me")
    assert response.status_code == status_code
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
