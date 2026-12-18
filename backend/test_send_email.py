import base64

import pytest
import resend
from fastapi.testclient import TestClient

import main
from Launcher.login.model.login_model import GoogleUser
from Launcher.login.service.google_auth_service import GoogleAuthService, NotLoggedInError

client = TestClient(main.app)
ADMIN = "owner@test.com"
VALID = {"to_email": "friend@example.com", "subject": "안녕하세요", "body": "본문입니다"}


class FakeResend:
    """resend.Emails.send 대신 쓰는 가짜. 실제로 메일을 보내지 않는다."""

    sent = []

    @staticmethod
    def send(params):
        FakeResend.sent.append(params)
        return {"id": "fake-mail-id"}


def login_as(monkeypatch, email):
    async def fake_session(self, access_token, refresh_token):
        if email is None:
            raise NotLoggedInError()
        return GoogleUser(name="tester", email=email), "access", None

    monkeypatch.setattr(GoogleAuthService, "get_current_session", fake_session)


@pytest.fixture(autouse=True)
def fake_resend(monkeypatch):
    FakeResend.sent = []
    monkeypatch.setenv("RESEND_API_KEY", "re_dummy_key_for_test")
    monkeypatch.setenv("ADMIN_EMAIL", ADMIN)
    monkeypatch.setattr(resend.Emails, "send", FakeResend.send)


def test_sends_mail_as_admin_with_attachment(monkeypatch):
    login_as(monkeypatch, ADMIN)
    body = {**VALID, "attachments": [{"filename": "note.txt", "content_base64": base64.b64encode(b"hello").decode()}]}

    response = client.post("/send-email", json=body)

    assert response.status_code == 200
    assert response.json() == {"sent": True, "message_id": "fake-mail-id"}
    mail = FakeResend.sent[0]
    assert mail["to"] == ["friend@example.com"]
    assert mail["reply_to"] == ADMIN
    assert mail["subject"] == "안녕하세요"
    assert mail["attachments"][0]["filename"] == "note.txt"


def test_requires_google_login(monkeypatch):
    login_as(monkeypatch, None)

    response = client.post("/send-email", json=VALID)

    assert response.status_code == 401
    assert FakeResend.sent == []


def test_rejects_other_account(monkeypatch):
    login_as(monkeypatch, "someone@else.com")

    response = client.post("/send-email", json=VALID)

    assert response.status_code == 403
    assert FakeResend.sent == []


@pytest.mark.parametrize(
    "body",
    [
        {**VALID, "to_email": "not-an-email"},
        {**VALID, "subject": "줄\n바꿈"},
        {**VALID, "body": "   "},
        {**VALID, "attachments": [{"filename": "virus.exe", "content_base64": "aGVsbG8="}]},
    ],
)
def test_rejects_invalid_input(monkeypatch, body):
    login_as(monkeypatch, ADMIN)

    response = client.post("/send-email", json=body)

    assert response.status_code == 422
    assert FakeResend.sent == []
