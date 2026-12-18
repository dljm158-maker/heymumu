import base64

import pytest
import resend
from fastapi.testclient import TestClient
from resend import exceptions as resend_errors

import main

client = TestClient(main.app)
VALID = {"reply_to": "user@example.com", "message": "안녕하세요"}
FAKE_KEY = "re_dummy_key_for_test"


class FakeResend:
    """resend.Emails.send 대신 쓰는 가짜. 실제로 메일을 보내지 않는다."""

    sent = []
    error = None

    @staticmethod
    def send(params):
        if FakeResend.error:
            raise FakeResend.error
        FakeResend.sent.append(params)
        return {"id": "fake-mail-id"}


@pytest.fixture(autouse=True)
def fake_resend(monkeypatch):
    FakeResend.sent = []
    FakeResend.error = None
    monkeypatch.setenv("RESEND_API_KEY", FAKE_KEY)
    monkeypatch.setattr(main, "CONTACT_RECIPIENT", "owner@test")
    monkeypatch.setattr(resend.Emails, "send", FakeResend.send)
    main.contact_send_times.clear()


def test_sends_mail_with_attachment():
    body = {
        **VALID,
        "attachments": [
            {
                "filename": "C:\\dir\\note.txt",
                "content_base64": base64.b64encode(b"hello").decode(),
            }
        ],
    }
    response = client.post("/contact", json=body)

    assert response.status_code == 200
    assert response.json() == {"sent": True}
    mail = FakeResend.sent[0]
    assert mail["to"] == ["owner@test"]
    assert mail["from"] == "Hey MUMU <hello@meetmooai.com>"
    assert mail["reply_to"] == "user@example.com"
    assert "안녕하세요" in mail["text"]
    attachment = mail["attachments"][0]
    assert attachment["filename"] == "note.txt"
    assert attachment["content_type"] == "text/plain"
    assert base64.b64decode(attachment["content"]) == b"hello"


@pytest.mark.parametrize(
    "body",
    [
        {**VALID, "reply_to": "not-an-email"},
        {**VALID, "reply_to": "a@b.com\nBcc: x@y.com"},
        {**VALID, "message": "   "},
        {**VALID, "attachments": [{"filename": "a.exe", "content_base64": "aGk="}]},
        {**VALID, "attachments": [{"filename": "a.txt", "content_base64": "!!"}]},
        {
            **VALID,
            "attachments": [{"filename": "a.txt", "content_base64": "aGk="}] * 4,
        },
    ],
)
def test_rejects_invalid_input(body):
    response = client.post("/contact", json=body)

    assert response.status_code == 422
    assert FakeResend.sent == []


def test_rejects_oversized_attachment(monkeypatch):
    monkeypatch.setattr(main, "CONTACT_MAX_TOTAL_ATTACHMENT_BYTES", 3)
    body = {
        **VALID,
        "attachments": [{"filename": "a.txt", "content_base64": "aGVsbG8="}],
    }
    assert client.post("/contact", json=body).status_code == 422
    assert FakeResend.sent == []


def test_rejects_attachments_over_total_limit(monkeypatch):
    # 파일 하나씩은 한도(8바이트) 안이지만 합치면 10바이트라 거절해야 한다.
    monkeypatch.setattr(main, "CONTACT_MAX_TOTAL_ATTACHMENT_BYTES", 8)
    hello = "aGVsbG8="  # "hello" (5바이트)
    body = {
        **VALID,
        "attachments": [
            {"filename": "a.txt", "content_base64": hello},
            {"filename": "b.txt", "content_base64": hello},
        ],
    }

    response = client.post("/contact", json=body)

    assert response.status_code == 422
    assert "합쳐 3MB" in response.json()["detail"]
    assert FakeResend.sent == []


def test_reports_missing_resend_key(monkeypatch):
    monkeypatch.setenv("RESEND_API_KEY", "")

    response = client.post("/contact", json=VALID)

    assert response.status_code == 503
    assert FakeResend.sent == []


def test_reports_send_failure_without_key():
    FakeResend.error = resend_errors.InvalidApiKeyError(f"API key {FAKE_KEY} is invalid", "401", "invalid_api_key")

    response = client.post("/contact", json=VALID)

    assert response.status_code == 502
    assert "메일 발송 키가 올바르지 않습니다" in response.json()["detail"]
    assert FAKE_KEY not in response.text


def test_limits_five_mails_per_minute():
    for _ in range(5):
        assert client.post("/contact", json=VALID).status_code == 200

    response = client.post("/contact", json=VALID)

    assert response.status_code == 429
    assert "1분에 5통" in response.json()["detail"]
    assert len(FakeResend.sent) == 5


def test_rate_limit_resets_after_one_minute(monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(main.time, "monotonic", lambda: clock[0])
    for _ in range(5):
        client.post("/contact", json=VALID)
    assert client.post("/contact", json=VALID).status_code == 429

    clock[0] += 60

    assert client.post("/contact", json=VALID).status_code == 200
