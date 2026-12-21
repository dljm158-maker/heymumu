import imaplib
from email.message import EmailMessage

import pytest
from fastapi.testclient import TestClient

import main
from auth.model.auth_model import GoogleUser
from auth.service.google_auth_service import GoogleAuthService, NotLoggedInError, SupabaseSession

client = TestClient(main.app)
ADMIN = "owner@test.com"
PASSWORD = "abcd efgh ijkl mnop"


def make_mail(subject, plain=None, html=None, reply_to=None):
    mail = EmailMessage()
    mail["From"] = "홍길동 <sender@example.com>"
    mail["To"] = ADMIN
    mail["Subject"] = subject
    if reply_to:
        mail["Reply-To"] = reply_to
    if plain is not None:
        mail.set_content(plain)
    if html is not None:
        mail.set_content(html, subtype="html")
    return mail.as_bytes()


class FakeImap:
    """imaplib.IMAP4_SSL 대신 쓰는 가짜. 실제 Gmail에 연결하지 않는다."""

    mails = []
    selected = []
    login_error = None

    def __init__(self, host, timeout):
        assert host == "imap.gmail.com"

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return None

    def login(self, address, password):
        assert (address, password) == (ADMIN, "abcdefghijklmnop")
        if FakeImap.login_error:
            raise FakeImap.login_error

    def list(self):
        return "OK", [b'(\\HasNoChildren) "/" "INBOX"', b'(\\HasNoChildren \\Sent) "/" "[Gmail]/&vPSwuA-"']

    def select(self, name, readonly):
        assert readonly is True
        FakeImap.selected.append(name)
        return "OK", [str(len(FakeImap.mails)).encode()]

    def fetch(self, numbers, query):
        assert "BODY.PEEK[]" in query
        first, last = map(int, numbers.split(":"))
        rows = []
        for number in range(first, last + 1):
            info = f'{number} (UID {100 + number} INTERNALDATE "18-Dec-2026 05:20:00 +0000" BODY[]<0> {{9}}'
            rows += [(info.encode(), FakeImap.mails[number - 1]), b")"]
        return "OK", rows


@pytest.fixture(autouse=True)
def fake_gmail(monkeypatch):
    FakeImap.mails, FakeImap.selected, FakeImap.login_error = [], [], None
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    monkeypatch.setenv("GMAIL_APP_PASSWORD", PASSWORD)
    monkeypatch.setattr(imaplib, "IMAP4_SSL", FakeImap)
    login_as(monkeypatch, ADMIN)


def login_as(monkeypatch, email, renewed=None):
    async def fake_session(self, access_token, refresh_token):
        if email is None:
            raise NotLoggedInError()
        return GoogleUser(name="tester", email=email), "access", renewed

    monkeypatch.setattr(GoogleAuthService, "get_current_session", fake_session)


def test_lists_newest_first_with_reply_address():
    html = "<style>p{}</style><p>안녕 &amp; 반가워요</p><script>alert(1)</script><p>둘째 줄</p>"
    FakeImap.mails = [make_mail("문의", "첫 메일", reply_to="visitor@example.com"), make_mail("HTML 메일", html=html)]

    response = client.get("/mails?folder=inbox")

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    body = response.json()
    assert body["total_count"] == 2
    newest, oldest = body["mails"]
    assert newest["subject"] == "HTML 메일"
    assert newest["body"] == "안녕 & 반가워요\n둘째 줄"
    assert newest["reply_to_email"] == "sender@example.com"
    assert oldest == {
        "id": "101",
        "from_name": "홍길동",
        "from_email": "sender@example.com",
        "to_email": ADMIN,
        "reply_to_email": "visitor@example.com",
        "subject": "문의",
        "body": "첫 메일",
        "received_at": "2026-12-18T05:20:00+00:00",
    }


def test_limits_to_twenty_and_finds_sent_folder():
    FakeImap.mails = [make_mail(f"mail {number}", "x") for number in range(1, 26)]

    body = client.get("/mails?folder=sent").json()

    assert FakeImap.selected == ['"[Gmail]/&vPSwuA-"']
    assert body["total_count"] == 25
    assert [mail["subject"] for mail in body["mails"]] == [f"mail {number}" for number in range(25, 5, -1)]


def test_broken_mail_does_not_break_list():
    FakeImap.mails = [
        b"From: \xff\xfe <\xff>\r\nSubject: \xc0\xaf\r\nContent-Type: text/plain; charset=nope\r\n\r\n\xff body",
        b"",
        make_mail("정상", "본문"),
    ]

    response = client.get("/mails?folder=inbox")

    assert response.status_code == 200
    assert len(response.json()["mails"]) == 3


def test_empty_folder():
    assert client.get("/mails?folder=inbox").json() == {"folder": "inbox", "total_count": 0, "mails": []}


@pytest.mark.parametrize(("email", "expected"), [(None, 401), ("someone@else.com", 403)])
def test_only_admin_can_read(monkeypatch, email, expected):
    login_as(monkeypatch, email)

    assert client.get("/mails?folder=inbox").status_code == expected
    assert FakeImap.selected == []


def test_reports_failures_without_secrets(monkeypatch):
    FakeImap.login_error = imaplib.IMAP4.error("bad password abcdefghijklmnop")
    rejected = client.get("/mails?folder=inbox")
    assert rejected.status_code == 502
    assert "abcd" not in rejected.text

    FakeImap.login_error = OSError("down")
    assert client.get("/mails?folder=inbox").status_code == 502

    assert client.get("/mails?folder=trash").status_code == 422

    monkeypatch.delenv("GMAIL_APP_PASSWORD")
    assert client.get("/mails?folder=inbox").status_code == 503


def test_keeps_renewed_login_even_on_failure(monkeypatch):
    login_as(monkeypatch, ADMIN, SupabaseSession(access_token="new-a", refresh_token="new-r"))
    monkeypatch.delenv("GMAIL_APP_PASSWORD")

    response = TestClient(main.app).get("/mails?folder=inbox")

    assert response.status_code == 503
    assert "new-r" in response.headers["set-cookie"]
