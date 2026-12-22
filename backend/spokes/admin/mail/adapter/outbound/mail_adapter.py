import logging
import os
import sys
from pathlib import Path

import resend
from dotenv import load_dotenv

# Resend로 메일 1통을 보내는 서비스. 누구나 부를 수 있는 API 주소는 만들지 않았다.
# 키(RESEND_API_KEY)는 backend/.env에서 읽고, 화면·오류·로그 어디에도 키 값을 남기지 않는다.
#
# 터미널 테스트 (backend 폴더, venv 활성화 상태):
#   python -m spokes.admin.mail.adapter.outbound.mail_adapter 받는주소@example.com          → 설정만 확인 (발송 안 함)
#   python -m spokes.admin.mail.adapter.outbound.mail_adapter 받는주소@example.com --send   → 테스트 메일 1통 발송

SENDER = "Hey MUMU <hello@meetmooai.com>"
ENV_PATH = Path(__file__).resolve().parents[5] / ".env"  # backend/.env

logger = logging.getLogger(__name__)


class MailConfigError(Exception):
    """메일 발송 설정(키)이 없을 때"""


class MailSendError(Exception):
    """Resend가 발송을 거절하거나 연결에 실패했을 때"""


# Resend 오류 종류별 쉬운 안내. 원래 오류 문구는 키 일부가 섞일 수 있어 그대로 보여 주지 않는다.
ERROR_MESSAGES = {
    "InvalidApiKeyError": "메일 발송 키가 올바르지 않습니다. backend/.env의 RESEND_API_KEY를 확인해 주세요.",
    "MissingApiKeyError": "메일 발송 키(RESEND_API_KEY)가 없습니다. backend/.env를 확인해 주세요.",
    "ValidationError": "메일을 보내지 못했습니다. 받는 주소와 보내는 도메인(meetmooai.com)의 인증(Verified) 상태를 확인해 주세요.",
    "MissingRequiredFieldsError": "메일에 꼭 필요한 항목(받는 사람, 제목, 내용)이 빠졌습니다.",
    "RateLimitError": "짧은 시간에 너무 많이 보냈습니다. 잠시 뒤 다시 시도해 주세요.",
}
DEFAULT_ERROR = "메일을 보내지 못했습니다. 인터넷 연결과 Resend 설정을 확인한 뒤 다시 시도해 주세요."


class MailService:

    def __init__(self):
        pass

    def is_configured(self) -> bool:
        """True when RESEND_API_KEY exists. The value itself is never returned or printed."""
        return bool(os.getenv("RESEND_API_KEY", "").strip())

    def send(
        self,
        to: str,
        subject: str,
        html: str | None = None,
        text: str | None = None,
        reply_to: str | None = None,
        attachments: list[dict[str, str]] | None = None,
    ) -> str:
        """Send one mail and return the Resend mail id. Raise MailConfigError or MailSendError with Korean messages.

        attachments: [{"filename": ..., "content": base64 문자열, "content_type": ...}]
        """
        api_key = os.getenv("RESEND_API_KEY", "").strip()
        if not api_key:
            raise MailConfigError(ERROR_MESSAGES["MissingApiKeyError"])
        if "@" not in to:
            raise MailSendError("받는 주소가 올바른 메일 주소가 아닙니다.")

        resend.api_key = api_key
        try:
            params: dict = {"from": SENDER, "to": [to], "subject": subject}
            if html:
                params["html"] = html
            if text:
                params["text"] = text
            if reply_to:
                params["reply_to"] = reply_to
            if attachments:
                params["attachments"] = attachments
            response = resend.Emails.send(params)
        except Exception as error:
            # 로그에는 오류 종류 이름만 남긴다. (키, 원래 오류 문구, 받는 주소는 남기지 않는다)
            logger.warning("Resend mail send failed: %s", type(error).__name__)
            raise MailSendError(ERROR_MESSAGES.get(type(error).__name__, DEFAULT_ERROR)) from None
        finally:
            resend.api_key = None  # 모듈 전역에 키를 남겨 두지 않는다

        mail_id = response.get("id") if isinstance(response, dict) else None
        if not mail_id:
            logger.warning("Resend mail send returned no id")
            raise MailSendError(DEFAULT_ERROR)
        return str(mail_id)


def run_terminal_test(arguments: list[str]) -> int:
    """Terminal test. Without --send it only checks the settings."""
    load_dotenv(ENV_PATH)
    addresses = [argument for argument in arguments if not argument.startswith("--")]
    should_send = "--send" in arguments
    if len(addresses) != 1:
        print("사용법: python -m spokes.admin.mail.adapter.outbound.mail_adapter 받는주소@example.com [--send]")
        return 2

    service = MailService()
    print(f"보내는 사람: {SENDER}")
    print(f"받는 사람: {addresses[0]}")
    print(f"발송 키 설정: {'있음' if service.is_configured() else '없음'}")
    if not should_send:
        print("확인만 했습니다. 실제로 보내려면 끝에 --send를 붙여 실행해 주세요.")
        return 0 if service.is_configured() else 1

    try:
        mail_id = service.send(
            addresses[0],
            "Hey MUMU 테스트 메일",
            "<p>안녕하세요, Hey MUMU입니다.</p><p>Resend 메일 발송 테스트가 성공했습니다.</p>",
        )
    except (MailConfigError, MailSendError) as error:
        print(f"실패: {error}")
        return 1
    print(f"보냈습니다. (Resend 메일 ID: {mail_id})")
    return 0


if __name__ == "__main__":
    sys.exit(run_terminal_test(sys.argv[1:]))
