import json
import logging

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.outbound.google_auth_adapter import ACCESS_COOKIE
from shared.auth.adapter.outbound.login_code_limit_adapter import LoginCodeLimitAdapter
from spokes.admin.mail.adapter.outbound.mail_adapter import MailService

# 로그인할 수 있는 사람(관리자와 명단 회원)과 메일 번호 로그인을 처음부터 끝까지 확인한다.
# Supabase는 메모리에 만든 가짜만 쓴다. 실제 Supabase, 메일, DB에는 닿지 않는다.
ADMIN = "admin@example.com"
TEAM3 = "team3@example.com"
TEAM1 = "team1@example.com"
OUTSIDER = "outsider@example.com"
CODE = "123456"
NEW_PASSWORD = "new-password-1"

client = TestClient(app, follow_redirects=False)


class FakeSupabase:
    def __init__(self):
        self.roster = [
            {"id": 1, "name": "three", "email": f" {TEAM3.upper()} ", "team": "3팀", "role": ""},
            {"id": 2, "name": "one", "email": TEAM1, "team": "1팀", "role": ""},
        ]
        # 이미 계정이 있는 사람. 비밀번호는 모두 "old-password"다.
        self.accounts = {email: {"password": "old-password", "password_set": True} for email in (ADMIN, OUTSIDER)}
        self.mails = []
        self.calls = []
        self.roster_down = False
        self.send_status = 200
        self.verify_status = None
        self.hits = {}
        self.limit_status = 200

    async def send(self, _client, request, **kwargs):
        path, body = request.url.path, json.loads(request.content) if request.content else {}
        self.calls.append((request.method, path, dict(request.url.params), body))
        status, result = self.answer(request, path, body)
        return httpx.Response(status, json=result, request=request)

    def answer(self, request, path, body):
        assert request.url.host == "fake.local"
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        if path == "/rest/v1/rpc/take_rate_limit":
            if self.limit_status != 200:
                return self.limit_status, {}
            for rule in body["p_rules"]:
                if self.hits.get(rule["key"], 0) >= rule["limit"]:
                    return 200, rule["window_seconds"]
            for rule in body["p_rules"]:
                self.hits[rule["key"]] = self.hits.get(rule["key"], 0) + 1
            return 200, 0
        if path == "/rest/v1/rate_limit_hits":
            self.hits.pop(request.url.params["key"].removeprefix("eq."), None)
            return 200, []
        if path == "/rest/v1/users":
            return (503, {}) if self.roster_down else (200, self.roster)
        if path == "/auth/v1/admin/users":
            if body["email"] in self.accounts:
                return 422, {"error_code": "email_exists"}
            self.accounts[body["email"]] = {"password": None, **body["app_metadata"]}
            return 200, {}
        if path.startswith("/auth/v1/admin/users/"):
            self.accounts[path.rsplit("/", 1)[1]].update(body["app_metadata"])
            return 200, {}
        if path == "/auth/v1/otp":
            if self.send_status == 200:
                self.mails.append(body["email"])
            return self.send_status, {}
        if path == "/auth/v1/verify":
            if self.verify_status:
                return self.verify_status, {}
            if body["token"] == CODE and body["email"] in self.mails:
                return 200, self.session(body["email"])
            return 403, {"error_code": "otp_expired"}
        if path == "/auth/v1/token":
            account = self.accounts.get(body.get("email", ""))
            if account and account["password"] == body.get("password"):
                return 200, self.session(body["email"])
            return 400, {"error_code": "invalid_credentials"}
        if path == "/auth/v1/user" and token in self.accounts:
            if request.method == "PUT":
                self.accounts[token]["password"] = body["password"]
            return 200, self.user(token)
        return (200, {}) if path == "/auth/v1/logout" else (401, {})

    def user(self, email):
        account = self.accounts[email]
        metadata = {"password_set": account["password_set"]}
        return {"id": email, "email": email, "email_confirmed_at": "2026-01-01T00:00:00Z", "app_metadata": metadata}

    def session(self, email):
        return {"access_token": email, "refresh_token": "refresh", "user": self.user(email)}

    def paths(self):
        return [path for _, path, _, _ in self.calls]


@pytest.fixture(autouse=True)
def supabase(monkeypatch):
    fake = FakeSupabase()

    async def send(self, request, **kwargs):
        return await fake.send(self, request, **kwargs)

    settings = {
        "ADMIN_EMAIL": ADMIN,
        "ADMIN_MEMBER_EMAIL": "",
        "SUPABASE_URL": "https://fake.local",
        "SUPABASE_PUBLISHABLE_KEY": "public",
        "SUPABASE_SECRET_KEY": "sb_secret_fake",
    }
    for name, value in settings.items():
        monkeypatch.setenv(name, value)
    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    monkeypatch.setattr(LoginCodeLimitAdapter, "_requests", {})
    monkeypatch.setattr(LoginCodeLimitAdapter, "_attempts", {})
    client.cookies.clear()
    return fake


@pytest.fixture
def clock(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(LoginCodeLimitAdapter, "_now", staticmethod(lambda: now[0]))
    return now


def ask(email):
    return client.post("/auth/code", json={"email": email})


def verify(email, code=CODE):
    return client.post("/auth/code/verify", json={"email": email, "code": code})


def use_session(email):
    client.cookies.clear()
    client.cookies.set(ACCESS_COOKIE, email)


# 처음 온 사람: 번호 → 비밀번호 설정 → 로그인 유지 → 다음에는 메일과 비밀번호로 로그인
@pytest.mark.parametrize("email,office", [(TEAM3, True), (TEAM1, False)])
def test_first_visit(supabase, email, office):
    assert ask(f" {email.upper()} ").json() == {"accepted": True, "code_length": 6, "resend_after_seconds": 60}
    assert supabase.mails == [email]
    assert verify(email, " 123 456 ").json() == {"authenticated": True}

    # 비밀번호를 정하기 전에는 내 정보만 보인다.
    profile = client.get("/members/me").json()
    assert (profile["password_set"], profile["can_enter_office"], profile["can_enter_lounge"]) == (False, False, False)
    assert client.get("/address-book").status_code == 403

    body = {"password": NEW_PASSWORD, "password_confirm": NEW_PASSWORD}
    assert client.post("/members/me/password", json=body).json() == {"password_set": True}
    assert supabase.calls[-1][1:3] == ("/auth/v1/logout", {"scope": "others"})
    profile = client.get("/members/me").json()
    assert (profile["password_set"], profile["can_enter_office"], profile["can_enter_lounge"]) == (True, office, True)
    assert client.get("/address-book").status_code == (200 if office else 403)
    assert client.get("/mails?folder=inbox").status_code == 403

    client.cookies.clear()
    login = client.post("/auth/login", json={"email": email, "password": NEW_PASSWORD})
    assert login.json() == {"authenticated": True, "is_admin": False}


# 비밀번호를 잊은 사람도 같은 방식이다. 번호가 맞으면 새 비밀번호를 정할 때까지 다른 화면을 못 쓴다.
def test_forgot_password(supabase):
    supabase.accounts[TEAM3] = {"password": "old-password", "password_set": True}
    ask(TEAM3)
    assert verify(TEAM3).status_code == 200
    assert client.get("/members/me").json()["password_set"] is False
    assert client.get("/address-book").status_code == 403


# 명단 밖과 관리자 메일도 같은 응답을 받지만 계정과 메일은 만들어지지 않는다. 번호를 맞게 넣어도 들어올 수 없다.
@pytest.mark.parametrize("email", [OUTSIDER, "nobody@example.com", ADMIN])
def test_code_is_only_for_roster(supabase, email):
    assert ask(email).json() == ask(TEAM1).json()
    assert supabase.mails == [TEAM1]
    supabase.mails.append(email)
    refused, wrong = verify(email), verify(TEAM1, "000000")
    assert (refused.status_code, refused.json()) == (wrong.status_code, wrong.json()) == (401, wrong.json())
    assert ACCESS_COOKIE not in refused.cookies


# 발송에 실패하거나 명단을 못 읽어도 응답은 같다.
@pytest.mark.parametrize("problem", [{"send_status": 429}, {"send_status": 500}, {"roster_down": True}])
def test_send_failure_looks_the_same(supabase, problem):
    for name, value in problem.items():
        setattr(supabase, name, value)
    assert ask(TEAM3).json() == {"accepted": True, "code_length": 6, "resend_after_seconds": 60}
    assert supabase.mails == []


def test_resend_after_60_seconds(supabase, clock):
    ask(TEAM3)
    clock[0] += 20
    assert ask(TEAM3).json()["resend_after_seconds"] == 40
    assert supabase.mails == [TEAM3]
    clock[0] += 40
    assert ask(TEAM3).json()["resend_after_seconds"] == 60
    assert supabase.mails == [TEAM3, TEAM3]


@pytest.mark.parametrize("email", [TEAM3, OUTSIDER])
def test_too_many_requests(clock, email):
    for _ in range(5):
        assert ask(email).status_code == 200
        clock[0] += 60
    assert (ask(email).status_code, ask(email).json()["detail"]) == (429, "번호를 너무 많이 요청했어요. 한 시간 뒤에 다시 시도해 주세요.")
    clock[0] += 3600
    assert ask(email).status_code == 200


# 다섯 번 틀리면 맞는 번호도 10분 동안 받지 않는다. 다른 사람에게는 영향이 없다.
@pytest.mark.parametrize("email", [TEAM3, OUTSIDER])
def test_too_many_attempts(supabase, clock, email):
    ask(TEAM3), ask(TEAM1)
    for _ in range(5):
        assert verify(email, "000000").json()["detail"].startswith("번호가 맞지 않거나 시간이 지났어요.")
    calls = len(supabase.calls)
    blocked = verify(email)
    assert (blocked.status_code, blocked.json()["detail"]) == (429, "번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.")
    assert len(supabase.calls) == calls
    assert verify(TEAM1).status_code == 200
    clock[0] += 600
    assert verify(email).status_code == (200 if email == TEAM3 else 401)


@pytest.mark.parametrize("code", ["12345", "1234567", "abcdef", "１２３４５６"])
def test_code_must_be_six_digits(supabase, code):
    response = verify(TEAM3, code)
    assert (response.status_code, response.json()["detail"]) == (422, "번호 6자리를 모두 입력해 주세요.")
    assert supabase.calls == []


@pytest.mark.parametrize("status,expected", [(429, 429), (500, 502)])
def test_supabase_trouble_on_verify(supabase, status, expected):
    supabase.verify_status = status
    response = verify(TEAM3)
    assert response.status_code == expected
    assert ACCESS_COOKIE not in response.cookies


def test_code_and_email_are_not_logged(supabase, caplog):
    caplog.set_level(logging.DEBUG)
    ask(TEAM3)
    verify(TEAM3, "654321")
    verify(TEAM3)
    supabase.send_status = 500
    ask(TEAM1)
    assert caplog.records
    for secret in (TEAM3, TEAM1, CODE, "654321"):
        assert secret not in caplog.text


# 명단 밖 사람은 비밀번호가 맞아도 틀렸을 때와 같은 문구를 본다.
@pytest.mark.parametrize("email,status_code,is_admin", [(ADMIN, 200, True), (TEAM3, 200, False), (TEAM1, 200, False), (OUTSIDER, 401, None)])
def test_password_login(supabase, email, status_code, is_admin):
    supabase.accounts.setdefault(email, {"password": "old-password", "password_set": True})
    response = client.post("/auth/login", json={"email": email, "password": "old-password"})
    assert response.status_code == status_code
    assert (ACCESS_COOKIE in response.cookies) is (status_code == 200)
    if status_code == 200:
        assert response.json() == {"authenticated": True, "is_admin": is_admin}
    else:
        assert response.json() == client.post("/auth/login", json={"email": email, "password": "wrong"}).json()
        assert "/auth/v1/logout" in supabase.paths()


def login(email, password="wrong"):
    return client.post("/auth/login", json={"email": email, "password": password})


# 열 번 틀리면 맞는 비밀번호도 받지 않는다. 명단에 없는 메일도 같고, 다른 사람에게는 영향이 없다.
@pytest.mark.parametrize("email", [ADMIN, TEAM3, "nobody@example.com"])
def test_too_many_logins(supabase, email):
    for person in (TEAM3, TEAM1):
        supabase.accounts[person] = {"password": "old-password", "password_set": True}
    for number in range(10):
        assert login(email.upper() if number % 2 else f" {email} ").status_code == 401
    supabase.calls.clear()
    blocked = login(email, "old-password")
    assert (blocked.status_code, blocked.json()["detail"]) == (
        429,
        "로그인을 여러 번 실패했어요. 15분 뒤에 다시 시도해 주세요. Google 로그인은 지금도 쓸 수 있어요.",
    )
    assert supabase.paths() == ["/rest/v1/rpc/take_rate_limit"]  # 비밀번호는 확인하지 않는다
    assert login(TEAM1, "old-password").status_code == 200
    assert email not in str(supabase.hits)


# 성공하면 실패 횟수를 지운다. 명단 밖 계정은 비밀번호가 맞아도 지우지 않는다.
def test_success_clears_failures(supabase):
    for _ in range(9):
        login(ADMIN), login(OUTSIDER)
    assert login(ADMIN, "old-password").status_code == 200
    assert login(OUTSIDER, "old-password").status_code == 401
    assert login(ADMIN).status_code == 401
    assert login(OUTSIDER).status_code == 429


# 횟수를 셀 수 없으면 통과시키지 않는다.
def test_login_without_counter(supabase):
    supabase.limit_status = 500
    assert login(ADMIN, "old-password").status_code == 503
    assert "/auth/v1/token" not in supabase.paths()


CONTACT = {"reply_to": "Visitor@example.com", "message": "hello"}


@pytest.fixture
def contact_mails(monkeypatch):
    sent = []
    monkeypatch.setattr(MailService, "send", lambda self, to, subject, **options: sent.append(options["reply_to"]) or "id")
    return sent


def test_contact_limits(supabase, contact_mails):
    assert client.post("/contact", json=CONTACT).json() == {"sent": True}
    rules = supabase.calls[-1][3]["p_rules"]
    assert [(rule["limit"], rule["window_seconds"]) for rule in rules] == [(5, 3600), (5, 60), (50, 86400)]
    assert "example.com" not in str(rules)
    # 1분 제한이 풀려도 같은 회신 메일(대소문자 무시)은 한 시간에 다섯 통까지다.
    for _ in range(4):
        supabase.hits.pop("contact-minute")
        assert client.post("/contact", json={**CONTACT, "reply_to": "visitor@EXAMPLE.com"}).status_code == 200
    supabase.hits.pop("contact-minute")
    blocked = client.post("/contact", json=CONTACT)
    assert (blocked.status_code, blocked.json()["detail"]) == (429, "보낼 수 있는 문의 수를 넘었습니다. 1시간 뒤에 다시 시도해 주세요.")
    assert client.post("/contact", json={**CONTACT, "reply_to": "other@example.com"}).status_code == 200
    assert len(contact_mails) == 6


def test_contact_without_counter(supabase, contact_mails):
    supabase.limit_status = 500
    assert client.post("/contact", json=CONTACT).status_code == 503
    assert client.post("/contact", json={**CONTACT, "reply_to": "wrong"}).status_code == 422
    assert contact_mails == []


# 이미 로그인된 명단 밖 계정도 다음 요청부터 막힌다. /auth/me는 비로그인과 똑같이 답한다.
@pytest.mark.parametrize(
    "email,me,profile,address_book",
    [(ADMIN, 200, 200, 200), (TEAM3, 200, 200, 200), (TEAM1, 200, 200, 403), (OUTSIDER, 401, 403, 403), ("nobody@example.com", 401, 401, 401)],
)
def test_existing_session(supabase, email, me, profile, address_book):
    if email in (TEAM3, TEAM1):
        supabase.accounts[email] = {"password": "old-password", "password_set": True}
    for path, expected in [("/auth/me", me), ("/members/me", profile), ("/address-book", address_book)]:
        use_session(email)
        assert client.get(path).status_code == expected
    if email == OUTSIDER:
        body = {"password": NEW_PASSWORD, "password_confirm": NEW_PASSWORD}
        assert client.post("/members/me/password", json=body).status_code == 403


# 명단을 못 읽으면 통과시키지 않는다. 관리자는 명단과 상관없이 그대로 된다.
def test_roster_down(supabase):
    supabase.accounts[TEAM3] = {"password": "old-password", "password_set": True}
    supabase.roster_down = True
    use_session(TEAM3)
    assert client.get("/auth/me").status_code == 503
    assert client.get("/members/me").status_code == 503
    use_session(ADMIN)
    assert client.get("/auth/me").json()["is_admin"] is True


@pytest.mark.parametrize("path", ["/auth/first-visit", "/auth/forgot-password", "/auth/email/confirm"])
def test_old_link_endpoints_are_gone(path):
    assert client.post(path, json={"email": TEAM3}).status_code == 404
