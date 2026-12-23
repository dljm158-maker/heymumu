import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.outbound.google_auth_adapter import ACCESS_COOKIE, REFRESH_COOKIE
from shared.auth.adapter.outbound.supabase_client_adapter import SupabaseClientAdapter
from spokes.team.member.domain.constants.office_room_constant import OfficeRoomConstant

# 룸 입장 상태 API 테스트. 메모리에 만든 가짜 Supabase만 쓰고 실제 DB에는 닿지 않는다.
# 가짜의 enter·sync는 docs/supabase-setup.sql의 DB 함수와 같은 규칙이다. (진짜 함수의 동시 입장은 DB에서 따로 확인했다)
ADMIN = "admin@example.com"
ADMIN_MEMBER = "owner@example.com"  # 관리자와 같은 사람의 명단 계정
TEAM3 = "team3@example.com"
TEAM1 = "team1@example.com"
NEW = "new@example.com"
OUTSIDER = "outsider@example.com"
EXPIRE_SECONDS = 180

client = TestClient(app)


class FakeSupabase:
    def __init__(self):
        people = [(1, "owner", ADMIN_MEMBER, "3팀"), (2, "three", TEAM3, "3팀"), (3, "one", TEAM1, "1팀"), (4, "new", NEW, "3팀")]
        self.roster = [{"id": i, "name": name, "email": email, "team": team, "role": ""} for i, name, email, team in people]
        self.rooms = {}  # role_id: [member_id, last_seen]
        self.now = 0
        self.room_status = 200
        self.roster_status = 200
        self.requests = []

    def answer(self, request, body):
        path = request.url.path
        self.requests.append((request.method, path, body))
        if path == "/auth/v1/user":
            email = request.headers["authorization"].removeprefix("Bearer ")
            if email == "expired":
                return 401, {}
            metadata = {"password_set": email != NEW}
            return 200, {"id": email, "email": email, "email_confirmed_at": "2026-01-01T00:00:00Z", "app_metadata": metadata}
        if path == "/auth/v1/token":
            return 200, {"access_token": TEAM3, "refresh_token": "renewed"}
        if path == "/rest/v1/users":
            return self.roster_status, self.roster
        if self.room_status != 200:
            return self.room_status, {"message": "private detail"}
        if path == "/rest/v1/rpc/enter_office_room":
            return 200, self.enter(body["p_member_id"], body["p_role_id"])
        if path == "/rest/v1/rpc/sync_office_rooms":
            return 200, self.sync(body["p_member_id"])
        assert (request.method, path) == ("DELETE", "/rest/v1/office_room_entries")
        self.remove(int(request.url.params["member_id"].removeprefix("eq.")))
        return 204, None

    def remove(self, member_id):
        self.rooms = {role: entry for role, entry in self.rooms.items() if entry[0] != member_id}

    def drop_expired(self):
        self.rooms = {role: entry for role, entry in self.rooms.items() if self.now - entry[1] <= EXPIRE_SECONDS}

    def enter(self, member_id, role_id):
        self.drop_expired()
        if role_id in self.rooms and self.rooms[role_id][0] != member_id:
            return False
        self.remove(member_id)
        self.rooms[role_id] = [member_id, self.now]
        return True

    def sync(self, member_id):
        names = {row["id"]: row["name"] for row in self.roster}
        live = {role: entry for role, entry in self.rooms.items() if self.now - entry[1] <= EXPIRE_SECONDS}
        for entry in live.values():
            if entry[0] == member_id:
                entry[1] = self.now
        return [{"role_id": role, "name": names[entry[0]], "is_mine": entry[0] == member_id} for role, entry in live.items()]


@pytest.fixture(autouse=True)
def supabase(monkeypatch):
    fake = FakeSupabase()

    async def send(self, request, **kwargs):
        assert request.url.host == "fake.local"
        status, result = fake.answer(request, json.loads(request.content) if request.content else {})
        return httpx.Response(status, json=result, request=request)

    settings = {
        "ADMIN_EMAIL": ADMIN,
        "ADMIN_MEMBER_EMAIL": ADMIN_MEMBER,
        "SUPABASE_URL": "https://fake.local",
        "SUPABASE_PUBLISHABLE_KEY": "public",
        "SUPABASE_SECRET_KEY": "sb_secret_fake",
    }
    for name, value in settings.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    client.cookies.clear()
    return fake


def call(email, action, body=None):
    client.cookies.clear()
    if email:
        client.cookies.set(ACCESS_COOKIE, email)
    return client.post(f"/office-rooms/{action}", json=body)


def enter(email, role_id):
    return call(email, "enter", {"role_id": role_id})


def rooms(email):
    response = call(email, "sync")
    assert response.status_code == 200
    return {room["role_id"]: (room["name"], room["is_mine"]) for room in response.json()["rooms"]}


# --- 누가 쓸 수 있나 ---
@pytest.mark.parametrize("action,body", [("sync", None), ("enter", {"role_id": "dba"}), ("leave", None)])
@pytest.mark.parametrize(
    "email,status_code", [(None, 401), (OUTSIDER, 403), (TEAM1, 403), (NEW, 403), (TEAM3, 200), (ADMIN, 200), (ADMIN_MEMBER, 200)]
)
def test_only_admin_and_team3(supabase, email, status_code, action, body):
    response = call(email, action, body)
    assert response.status_code == status_code
    if status_code != 200:
        assert supabase.rooms == {}
        assert not [path for _, path, _ in supabase.requests if "office_room" in path]


# --- 입장, 역할 바꾸기, 나가기 ---
def test_enter_is_seen_by_others():
    response = enter(TEAM3, "developer-1")
    assert response.status_code == 200
    assert response.json() == {"rooms": [{"role_id": "developer-1", "name": "three", "is_mine": True}]}
    assert response.headers["cache-control"] == "no-store"
    assert rooms(ADMIN) == {"developer-1": ("three", False)}


def test_taken_room_is_refused_and_old_room_stays():
    enter(TEAM3, "dba")
    enter(ADMIN, "architect")
    response = enter(ADMIN, "dba")
    assert response.status_code == 409
    assert response.json() == {"detail": "다른 팀원이 먼저 들어갔어요. 다른 역할을 골라 주세요."}
    assert rooms(ADMIN) == {"dba": ("three", False), "architect": ("owner", True)}


def test_change_role_frees_old_room():
    enter(TEAM3, "dba")
    enter(TEAM3, "publisher")
    assert rooms(ADMIN) == {"publisher": ("three", False)}
    assert enter(ADMIN, "dba").status_code == 200


def test_leave_frees_room_now():
    enter(TEAM3, "dba")
    assert call(TEAM3, "leave").json() == {"left": True}
    assert rooms(ADMIN) == {}
    assert call(TEAM3, "leave").status_code == 200  # 룸이 없어도 오류가 아니다


def test_admin_and_roster_account_are_one_person():
    enter(ADMIN, "architect")
    assert rooms(ADMIN_MEMBER) == {"architect": ("owner", True)}
    assert enter(ADMIN_MEMBER, "dba").status_code == 200
    assert rooms(ADMIN) == {"dba": ("owner", True)}


# --- 3분 규칙 ---
def test_signal_keeps_room_and_silence_frees_it(supabase):
    enter(TEAM3, "dba")
    for _ in range(5):
        supabase.now += 120  # 다른 탭을 보는 동안에도 신호는 온다
        assert rooms(TEAM3) == {"dba": ("three", True)}
    supabase.now += EXPIRE_SECONDS + 1
    assert rooms(ADMIN) == {}
    assert rooms(TEAM3) == {}  # 늦게 온 신호가 비워진 룸을 되살리지 않는다
    assert enter(ADMIN, "dba").status_code == 200


# --- 받는 값과 내보내는 값 ---
@pytest.mark.parametrize(
    "body",
    [{}, {"role_id": "admin"}, {"role_id": ""}, {"role_id": "dba", "name": "other"}, {"role_id": "dba", "email": TEAM3}, {"role_id": "dba", "member_id": 1}],
)
def test_enter_accepts_role_only(supabase, body):
    assert call(TEAM3, "enter", body).status_code == 422
    assert supabase.rooms == {}


def test_response_has_no_email():
    for role_id, email in zip(OfficeRoomConstant.ROLE_IDS, (ADMIN, TEAM3)):
        response = enter(email, role_id)
        assert "@" not in response.text
        assert all(set(room) == {"role_id", "name", "is_mine"} for room in response.json()["rooms"])


def test_room_gives_no_other_access():
    enter(TEAM3, "architect")
    assert client.get("/mails", params={"folder": "inbox"}).status_code == 403
    assert client.get("/members/me").json()["is_admin"] is False


# --- 실패 ---
def test_storage_error_is_hidden(supabase):
    supabase.room_status = 500
    for response in (call(TEAM3, "sync"), enter(TEAM3, "dba"), call(TEAM3, "leave")):
        assert response.status_code == 502
        assert response.json() == {"detail": "룸 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요."}


def test_admin_without_roster_entry(supabase, monkeypatch):
    monkeypatch.setenv("ADMIN_MEMBER_EMAIL", "")
    assert enter(ADMIN, "dba").status_code == 503
    assert supabase.rooms == {}
    monkeypatch.setenv("ADMIN_MEMBER_EMAIL", ADMIN_MEMBER)
    supabase.roster_status = 500
    assert enter(ADMIN, "dba").status_code == 503
    assert enter(TEAM3, "dba").status_code == 503


def test_renewed_login_is_kept_even_when_refused():
    enter(ADMIN, "dba")
    client.cookies.clear()
    client.cookies.set(ACCESS_COOKIE, "expired")
    client.cookies.set(REFRESH_COOKIE, "old")
    response = client.post("/office-rooms/enter", json={"role_id": "dba"})
    assert response.status_code == 409
    assert response.cookies[REFRESH_COOKIE] == "renewed"


# --- Supabase 연결 다시 쓰기 ---
def test_one_client_per_loop():
    async def pair():
        return SupabaseClientAdapter.client(), SupabaseClientAdapter.client()

    first, second = asyncio.run(pair())
    other, _ = asyncio.run(pair())
    assert first is second
    assert other is not first


@pytest.mark.parametrize("failures,ok", [(1, True), (2, False)])
def test_read_retries_once_on_dropped_connection(monkeypatch, failures, ok):
    sent = []

    async def send(self, request, **kwargs):
        sent.append(request)
        if len(sent) <= failures:
            raise httpx.RemoteProtocolError("dropped")
        return httpx.Response(200, request=request)

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    if ok:
        assert asyncio.run(SupabaseClientAdapter.get("https://fake.local/x", {})).status_code == 200
    else:
        with pytest.raises(httpx.RemoteProtocolError):
            asyncio.run(SupabaseClientAdapter.get("https://fake.local/x", {}))
    assert len(sent) == 2
