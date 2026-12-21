import json

import httpx
import pytest
from fastapi.testclient import TestClient

import main

ADMIN = "owner@test.com"
VISITOR = "visitor@test.com"
MAIL = {"to_email": "friend@example.com", "subject": "제목", "body": "본문"}


class FakeSupabase:
    """Supabase 대신 쓰는 가짜. 토큰 이름이 곧 로그인한 메일이다."""

    def __init__(self):
        self.google_email = ADMIN
        self.role = None
        self.error = None
        self.signup_body = {"id": "new-user"}
        self.logged_out = []
        self.requests = []

    def handle(self, request):
        self.requests.append(request)
        path, params = request.url.path, request.url.params
        if self.error and request.method == "POST":
            return httpx.Response(self.error[0], json={"error_code": self.error[1]})
        if path.endswith("/token"):
            body = json.loads(request.content)
            email = body["email"] if params["grant_type"] == "password" else self.google_email
            user = {"email": email, "app_metadata": {"role": self.role}}
            return httpx.Response(200, json={"access_token": email, "refresh_token": "refresh", "user": user})
        if path.endswith("/signup"):
            return httpx.Response(200, json=self.signup_body)
        email = request.headers["Authorization"].removeprefix("Bearer ")
        if path.endswith("/logout"):
            self.logged_out.append(email)
            return httpx.Response(204)
        return httpx.Response(200, json={"email": email})


@pytest.fixture
def supabase(monkeypatch):
    fake = FakeSupabase()
    real_client = httpx.AsyncClient
    monkeypatch.setattr(httpx, "AsyncClient", lambda **kwargs: real_client(transport=httpx.MockTransport(fake.handle)))
    monkeypatch.setenv("SUPABASE_URL", "https://supabase.test")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "dummy")
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    return fake


@pytest.fixture
def browser():
    return TestClient(main.app, follow_redirects=False)


def google_login(browser):
    browser.cookies.set("google_code_verifier", "verifier")
    return browser.get("/auth/google/callback", params={"code": "one-time-code"})


def test_admin_google_login_goes_to_admin_page(supabase, browser):
    response = google_login(browser)

    assert response.headers["location"].endswith("/admin")
    assert browser.get("/auth/me").json()["is_admin"] is True


def test_other_google_account_is_rejected(supabase, browser):
    supabase.google_email = "someone@gmail.com"

    response = google_login(browser)

    assert response.headers["location"].endswith("/login?google_error=not_admin")
    assert "sb_access_token" not in browser.cookies
    assert supabase.logged_out == ["someone@gmail.com"]
    assert browser.get("/auth/me").status_code == 401


def test_visitor_logs_in_but_is_not_admin(supabase, browser):
    response = browser.post("/auth/login", json={"email": VISITOR, "password": "password1"})

    assert response.json() == {"authenticated": True}
    assert "HttpOnly" in response.headers["set-cookie"]
    me = browser.get("/auth/me").json()
    assert (me["email"], me["is_admin"]) == (VISITOR, False)
    assert browser.get("/mails", params={"folder": "inbox"}).status_code == 403
    assert browser.post("/send-email", json=MAIL).status_code == 403


def test_logout_ends_visitor_session(supabase, browser):
    browser.post("/auth/login", json={"email": VISITOR, "password": "password1"})

    assert browser.post("/auth/logout").status_code == 200
    assert browser.get("/auth/me").status_code == 401


@pytest.mark.parametrize(("email", "role"), [(ADMIN, None), (ADMIN.upper(), None), ("other-admin@test.com", "admin")])
def test_admin_cannot_use_password_login(supabase, browser, email, role):
    supabase.role = role

    response = browser.post("/auth/login", json={"email": email, "password": "password1"})

    assert response.status_code == 403
    assert "set-cookie" not in response.headers
    assert supabase.logged_out == [email]


def test_old_admin_cookie_is_ignored(supabase, browser):
    browser.cookies.set("admin_access_token", ADMIN)

    assert browser.get("/mails", params={"folder": "inbox"}).status_code == 401


@pytest.mark.parametrize(
    ("error", "expected"), [((400, "invalid_credentials"), 401), ((400, "email_not_confirmed"), 403), ((429, "over_request_rate_limit"), 429), ((500, "x"), 502)]
)
def test_login_failures(supabase, browser, error, expected):
    supabase.error = error

    response = browser.post("/auth/login", json={"email": VISITOR, "password": "password1"})

    assert response.status_code == expected
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize(("body", "confirmation_required"), [({"id": "u"}, True), ({"access_token": "t"}, False)])
def test_signup(supabase, browser, body, confirmation_required):
    supabase.signup_body = body

    response = browser.post("/auth/signup", json={"email": VISITOR, "password": "password1"})

    assert response.json() == {"confirmation_required": confirmation_required}
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize("body", [{"email": "not-an-email", "password": "password1"}, {"email": VISITOR, "password": "short"}])
def test_signup_rejects_invalid_input(supabase, browser, body):
    assert browser.post("/auth/signup", json=body).status_code == 422
    assert supabase.requests == []


def test_signup_reports_when_mail_cannot_be_sent(supabase, browser):
    supabase.error = (400, "email_address_not_authorized")

    assert browser.post("/auth/signup", json={"email": VISITOR, "password": "password1"}).status_code == 503
