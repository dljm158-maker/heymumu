import base64
import binascii
import os
import re
from dataclasses import dataclass
from pathlib import Path

from starlette.concurrency import run_in_threadpool

from Launcher.login.service.google_auth_service import (
    GoogleAuthConfigError,
    GoogleAuthService,
    NotLoggedInError,
    SupabaseSession,
)
from Launcher.mail.model.send_email_model import SendEmailRequest, SendEmailResult
from Launcher.mail.service.mail_service import MailConfigError, MailSendError, MailService

# 관리자 메일 화면(/admin/mail-manager)에서 메일을 보낸다.
# - 관리자 확인: 구글 로그인(Supabase) 쿠키의 메일이 관리자 메일과 같아야 한다. (화면 잠금만으로는 막을 수 없다)
# - 발송: Resend(MailService, 보내는 주소 hello@meetmooai.com). 답장은 관리자 메일로 오도록 reply_to를 넣는다.

EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024  # 홈페이지 문의와 같은 합계 3MB (Vercel 요청 크기 한도)
ATTACHMENT_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".hwp": "application/x-hwp",
}


class AdminMailError(Exception):
    """화면에 보여 줄 한글 문구와 HTTP 상태 코드를 함께 담는다."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class AdminSession:
    email: str
    renewed: SupabaseSession | None  # 로그인이 새로 연장됐으면 쿠키를 바꿔 줘야 한다


class AdminMailService:

    def __init__(self, admin_email: str):
        self._admin_email = admin_email.strip().lower()

    async def require_admin(self, access_cookie: str | None, refresh_cookie: str | None) -> AdminSession:
        """Return the admin session. Raise AdminMailError 401 (not logged in) or 403 (not the admin)."""
        if not self._admin_email:
            raise AdminMailError(503, "서버에 관리자 메일(ADMIN_EMAIL)이 설정되어 있지 않습니다.")
        try:
            user, _, renewed = await GoogleAuthService().get_current_session(access_cookie, refresh_cookie)
        except GoogleAuthConfigError as error:
            raise AdminMailError(503, "서버에 Supabase 설정이 없습니다.") from error
        except NotLoggedInError as error:
            raise AdminMailError(401, "구글 로그인이 필요합니다. 관리자 Gmail 계정으로 구글 로그인한 뒤 다시 시도해 주세요.") from error
        if user.email.strip().lower() != self._admin_email:
            raise AdminMailError(403, "관리자 Gmail 계정으로 구글 로그인한 경우에만 메일을 보낼 수 있습니다.")
        return AdminSession(email=self._admin_email, renewed=renewed)

    async def send(self, request: SendEmailRequest) -> SendEmailResult:
        """Validate the request and send it with Resend. Raise AdminMailError with a Korean message."""
        to_email = request.to_email.strip()
        subject = request.subject.strip()
        body = request.body.strip()
        if not EMAIL_PATTERN.fullmatch(to_email):
            raise AdminMailError(422, "받는 사람 메일 주소를 올바르게 입력해 주세요.")
        if not subject or "\r" in subject or "\n" in subject:
            raise AdminMailError(422, "제목을 한 줄로 입력해 주세요.")
        if not body:
            raise AdminMailError(422, "내용을 입력해 주세요.")
        attachments = self._attachments(request)

        try:
            # Resend 라이브러리는 기다리는 동안 서버를 멈추게 하므로 별도 작업 공간에서 부른다.
            message_id = await run_in_threadpool(
                MailService().send,
                to_email,
                subject,
                text=body,
                reply_to=self._admin_email,
                attachments=attachments,
            )
        except MailConfigError as error:
            raise AdminMailError(503, "서버에 메일 발송 설정이 되어 있지 않습니다.") from error
        except MailSendError as error:
            raise AdminMailError(502, str(error)) from error
        return SendEmailResult(sent=True, message_id=message_id)

    def _attachments(self, request: SendEmailRequest) -> list[dict[str, str]]:
        attachments: list[dict[str, str]] = []
        total_bytes = 0
        for attachment in request.attachments:
            filename = Path(attachment.filename.replace("\\", "/")).name
            content_type = ATTACHMENT_TYPES.get(Path(filename).suffix.lower())
            if not filename or content_type is None:
                raise AdminMailError(422, "이미지 또는 PDF/TXT/DOC/HWP 파일만 첨부할 수 있습니다.")
            try:
                content = base64.b64decode(attachment.content_base64, validate=True)
            except (binascii.Error, ValueError) as error:
                raise AdminMailError(422, "첨부파일을 읽을 수 없습니다.") from error
            total_bytes += len(content)
            if not content or total_bytes > MAX_TOTAL_ATTACHMENT_BYTES:
                raise AdminMailError(422, "첨부파일은 비어 있지 않아야 하며 모두 합쳐 3MB 이하여야 합니다.")
            attachments.append(
                {"filename": filename, "content": base64.b64encode(content).decode("ascii"), "content_type": content_type}
            )
        return attachments


def admin_email_from_env(default: str) -> str:
    """ADMIN_EMAIL을 쓰고, 없으면 문의 메일 받는 주소(default)를 관리자 메일로 쓴다."""
    return os.getenv("ADMIN_EMAIL", "").strip() or default
