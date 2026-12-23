import json

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.outbound.google_auth_adapter import ACCESS_COOKIE, REFRESH_COOKIE

# 게임 개발 보고서 API 테스트. 메모리에 만든 가짜 Supabase만 쓰고 실제 DB에는 닿지 않는다.
ADMIN = "admin@example.com"
TEAM3 = "team3@example.com"
OUTSIDER = "outsider@example.com"
TOKEN = "t" * 40

client = TestClient(app)


class FakeSupabase:
    def __init__(self):
        self.reports = {"2026-12-22": "first", "2026-12-23": "second"}
        self.status = 200
        self.touched = False

    def answer(self, request):
        path, params = request.url.path, request.url.params
        if path == "/auth/v1/user":
            email = request.headers["authorization"].removeprefix("Bearer ")
            if email == "expired":
                return 401, {}
            return 200, {
                "id": email, "email": email, "email_confirmed_at": "2026-01-01T00:00:00Z", "app_metadata": {"password_set": True}
            }
        if path == "/auth/v1/token":
            return 200, {"access_token": ADMIN, "refresh_token": "renewed"}
        if path == "/rest/v1/users":
            return 200, [{"id": 1, "name": "three", "email": TEAM3, "team": "3팀", "role": ""}]
        assert path == "/rest/v1/game_reports"
        self.touched = True
        if self.status != 200:
            return self.status, {"message": "private detail"}
        if request.method == "GET":
            assert params["order"] == "report_date.desc"
            return 200, [{"report_date": day, "body": self.reports[day]} for day in sorted(self.reports, reverse=True)]
        if request.method == "POST":
            assert params["on_conflict"] == "report_date" and "merge-duplicates" in request.headers["prefer"]
            row = json.loads(request.content)
            self.reports[row["report_date"]] = row["body"]
            return 201, None
        day = params["report_date"].removeprefix("eq.")
        return 200, [{"report_date": day}] if self.reports.pop(day, None) is not None else []


@pytest.fixture(autouse=True)
def supabase(monkeypatch):
    fake = FakeSupabase()

    async def send(self, request, **kwargs):
        assert request.url.host == "fake.local"
        status, result = fake.answer(request)
        return httpx.Response(status, json=result, request=request)

    settings = {
        "ADMIN_EMAIL": ADMIN,
        "SUPABASE_URL": "https://fake.local",
        "SUPABASE_PUBLISHABLE_KEY": "public",
        "SUPABASE_SECRET_KEY": "sb_secret_fake",
        "GAME_REPORT_TOKEN": TOKEN,
    }
    for name, value in settings.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    client.cookies.clear()
    return fake


def login(email):
    client.cookies.clear()
    if email:
        client.cookies.set(ACCESS_COOKIE, email)


def save(body, token=TOKEN):
    return client.post("/game-reports", json=body, headers={"Authorization": f"Bearer {token}".encode()} if token else {})


# --- 보기와 삭제는 관리자만 ---
@pytest.mark.parametrize("email,status_code", [(None, 401), (OUTSIDER, 403), (TEAM3, 403)])
def test_others_cannot_read_or_delete(supabase, email, status_code):
    login(email)
    assert client.get("/game-reports").status_code == status_code
    assert client.delete("/game-reports/2026-12-23").status_code == status_code
    # 저장 토큰으로도 볼 수 없다.
    assert client.get("/game-reports", headers={"Authorization": f"Bearer {TOKEN}"}).status_code == status_code
    assert not supabase.touched


def test_admin_reads_newest_first():
    login(ADMIN)
    response = client.get("/game-reports")
    assert response.json() == {
        "reports": [{"report_date": "2026-12-23", "body": "second"}, {"report_date": "2026-12-22", "body": "first"}]
    }
    assert response.headers["cache-control"] == "no-store"


def test_admin_deletes_one_day(supabase):
    login(ADMIN)
    assert client.delete("/game-reports/2026-12-23").json() == {"deleted": True}
    assert supabase.reports == {"2026-12-22": "first"}
    assert client.delete("/game-reports/2026-12-23").status_code == 404
    assert client.delete("/game-reports/all").status_code == 422
    assert supabase.reports == {"2026-12-22": "first"}


# --- 저장은 토큰이 있을 때만 ---
def test_save_adds_and_replaces(supabase):
    assert save({"report_date": "2026-12-24", "body": " new \n"}).json() == {"saved": True}
    assert save({"report_date": "2026-12-24", "body": "again"}).status_code == 200
    assert supabase.reports["2026-12-24"] == "again" and len(supabase.reports) == 3


@pytest.mark.parametrize("token", [None, "", "wrong", TOKEN + "x", "토큰"])
def test_save_needs_token(supabase, token):
    login(ADMIN)  # 관리자 로그인으로도 저장은 할 수 없다
    assert save({"report_date": "2026-12-24", "body": "x"}, token).status_code == 401
    assert not supabase.touched


@pytest.mark.parametrize("value", ["", "short"])
def test_save_is_closed_without_setting(supabase, monkeypatch, value):
    monkeypatch.setenv("GAME_REPORT_TOKEN", value)
    assert save({"report_date": "2026-12-24", "body": "x"}, value).status_code == 503
    assert not supabase.touched


@pytest.mark.parametrize(
    "body",
    [
        {"report_date": "2026-12-24"},
        {"report_date": "yesterday", "body": "x"},
        {"report_date": "2026-12-24", "body": "  "},
        {"report_date": "2026-12-24", "body": "x" * 20001},
        {"report_date": "2026-12-24", "body": "x", "email": "y"},
    ],
)
def test_save_rejects_bad_input(supabase, body):
    assert save(body).status_code == 422
    assert not supabase.touched


# --- 실패 ---
def test_storage_error_is_hidden_and_login_is_kept(supabase):
    supabase.status = 404  # 표가 아직 없을 때
    client.cookies.set(ACCESS_COOKIE, "expired")
    client.cookies.set(REFRESH_COOKIE, "old")
    response = client.get("/game-reports")
    assert response.status_code == 502
    assert "private" not in response.text
    assert response.cookies[REFRESH_COOKIE] == "renewed"
    assert save({"report_date": "2026-12-24", "body": "x"}).status_code == 502
