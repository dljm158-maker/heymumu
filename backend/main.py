import base64
import binascii
import logging
import math
import os
import re
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from spokes.Launcher.feature.adapter.inbound.api.v1.router.feature_router import router as feature_router
from spokes.admin.game_report.adapter.inbound.api.v1.router.game_report_router import router as game_report_router
from spokes.admin.game_report.adapter.inbound.api.v1.router.game_report_router import save_router as game_report_save_router
from spokes.admin.mail.adapter.outbound.mail_adapter import MailConfigError, MailSendError, MailService
from spokes.admin.mail.adapter.inbound.api.v1.router.admin_router import router as admin_router
from shared.auth.adapter.inbound.api.v1.router.auth_router import router as auth_router
from shared.auth.adapter.inbound.api.v1.router.google_auth_router import router as google_auth_router
from shared.auth.adapter.outbound.repositories.rate_limit_repository import (
    RateLimitRepository,
    RateLimitRule,
    RateLimitUnavailableError,
)
from spokes.team.member.adapter.inbound.api.v1.router.member_router import admin_router as member_admin_router
from spokes.team.member.adapter.inbound.api.v1.router.member_router import router as member_router
from spokes.team.member.adapter.inbound.api.v1.router.office_room_router import router as office_room_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.cctv_router import router as cctv_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.crime_router import router as crime_router
from spokes.workspace.seoul.adapter.inbound.api.v1.router.seoul_router import router as seoul_router
from spokes.workspace.titanic.adapter.inbound.api.v1.router.titanic_router import router as titanic_router

load_dotenv(Path(__file__).with_name(".env"))

# 문의 메일 받는 주소 (backend/.env). 발송은 Resend(spokes/admin/mail/adapter/outbound/mail_adapter.py)로 한다.
CONTACT_RECIPIENT = os.getenv("CONTACT_RECIPIENT", "dljm158@gmail.com")

EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
CONTACT_MAX_ATTACHMENTS = 3
# 첨부 합계 한도. Vercel은 요청 하나를 약 4.5MB까지만 받고, base64로 보내면 크기가 약 1.33배가 되므로 3MB로 둔다.
CONTACT_MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024
# 문의 메일 발송 제한. 횟수는 DB에 세므로 서버가 새로 켜져도 이어진다.
CONTACT_SENDER_LIMIT, CONTACT_SENDER_WINDOW_SECONDS = 5, 60 * 60  # 회신 메일 하나당 (Drupal 문의 기능의 기본값)
CONTACT_TOTAL_LIMIT, CONTACT_TOTAL_WINDOW_SECONDS = 5, 60  # 모든 방문자를 합쳐
CONTACT_DAILY_LIMIT, CONTACT_DAILY_WINDOW_SECONDS = 50, 24 * 60 * 60  # 모든 방문자를 합쳐 (Resend 무료 한도 하루 100통의 절반)
CONTACT_ATTACHMENT_TYPES = {
    ".png": ("image", "png"),
    ".jpg": ("image", "jpeg"),
    ".jpeg": ("image", "jpeg"),
    ".gif": ("image", "gif"),
    ".webp": ("image", "webp"),
    ".pdf": ("application", "pdf"),
    ".txt": ("text", "plain"),
    ".doc": ("application", "msword"),
    ".docx": (
        "application",
        "vnd.openxmlformats-officedocument.wordprocessingml.document",
    ),
    ".hwp": ("application", "x-hwp"),
}

# FastAPI 실행
app = FastAPI()

# 프론트엔드 연결 설정
app.add_middleware(
    CORSMiddleware,
    # 배포된 프런트 도메인(예: https://xxx.vercel.app)은 CORS_ALLOW_ORIGINS 환경변수에
    # 쉼표로 구분해 추가한다.
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "https://www.meetmooai.com",
        "https://meetmooai.com",
        *[
            origin.strip().rstrip("/")
            for origin in os.getenv("CORS_ALLOW_ORIGINS", "").split(",")
            if origin.strip()
        ],
    ],
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

# 타이타닉 API (backend/spokes/titanic/controller)
app.include_router(titanic_router)

# 피처 작업 API (backend/spokes/Launcher/feature/adapter/inbound/api/v1/router)
app.include_router(feature_router)

# 서울 CCTV 배분 조건 확인 API (backend/spokes/seoul/controller)
app.include_router(cctv_router)

# 서울 CCTV 지도 패널의 지표별 배분 비중 전송 API (backend/spokes/seoul/controller)
app.include_router(seoul_router)

# 서울 범죄 상관관계·유형별 히트맵 API (backend/spokes/seoul/controller)
app.include_router(crime_router)

# 관리자 구글 로그인 API - Supabase 경유 (backend/shared/auth/adapter/inbound/api/v1/router)
app.include_router(google_auth_router)

# 방문자 이메일/비밀번호 로그인·회원가입 API (backend/shared/auth/adapter/inbound/api/v1/router)
app.include_router(auth_router)

# 관리자 메일 보내기·메일함 API (backend/spokes/admin/controller)
app.include_router(admin_router)

# 게임 개발실 보고서 보기·삭제 (관리자 전용), 저장 (보고 루틴 토큰) API (backend/spokes/admin/game_report)
app.include_router(game_report_router)
app.include_router(game_report_save_router)

# 팀원 My Page·주소록·팀 공간 API (backend/spokes/team/member)
app.include_router(member_router)

# 사무실 룸 입장 상태 API (관리자와 3팀, backend/spokes/team/member)
app.include_router(office_room_router)

# 주소록 추가·수정·삭제 (관리자 전용, backend/spokes/team/member)
app.include_router(member_admin_router)


# 서버 접속 기록에 구글 로그인 인증 코드(?code=...)가 남지 않도록 주소의 ? 뒤를 가린다.
class HideAuthCodeFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        if isinstance(args, tuple) and len(args) >= 3 and isinstance(args[2], str):
            path = args[2]
            if path.startswith("/auth/google/callback?"):
                record.args = (*args[:2], "/auth/google/callback?[hidden]", *args[3:])
        return True


logging.getLogger("uvicorn.access").addFilter(HideAuthCodeFilter())

class ContactAttachment(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_base64: str


class ContactMessage(BaseModel):
    reply_to: str = Field(max_length=254)
    message: str = Field(max_length=5000)
    attachments: list[ContactAttachment] = Field(
        default_factory=list, max_length=CONTACT_MAX_ATTACHMENTS
    )


def format_wait(seconds: int) -> str:
    if seconds < 60:
        return f"{seconds}초"
    if seconds < 60 * 60:
        return f"{math.ceil(seconds / 60)}분"
    return f"{math.ceil(seconds / 3600)}시간"


# 문의 메일 발송
@app.post("/contact")
async def send_contact_mail(contact: ContactMessage):
    reply_to = contact.reply_to.strip()
    message = contact.message.strip()

    if not EMAIL_PATTERN.fullmatch(reply_to):
        raise HTTPException(
            status_code=422, detail="회신받을 이메일 주소를 올바르게 입력해 주세요."
        )
    if not message:
        raise HTTPException(status_code=422, detail="내용을 입력해 주세요.")

    attachments: list[dict[str, str]] = []
    total_bytes = 0

    for attachment in contact.attachments:
        filename = Path(attachment.filename.replace("\\", "/")).name
        content_type = CONTACT_ATTACHMENT_TYPES.get(Path(filename).suffix.lower())
        if not filename or content_type is None:
            raise HTTPException(
                status_code=422,
                detail="이미지 또는 PDF/TXT/DOC/HWP 파일만 첨부할 수 있습니다.",
            )
        try:
            content = base64.b64decode(attachment.content_base64, validate=True)
        except (binascii.Error, ValueError) as error:
            raise HTTPException(
                status_code=422, detail="첨부파일을 읽을 수 없습니다."
            ) from error
        total_bytes += len(content)
        if not content or total_bytes > CONTACT_MAX_TOTAL_ATTACHMENT_BYTES:
            raise HTTPException(
                status_code=422,
                detail="첨부파일은 비어 있지 않아야 하며 모두 합쳐 3MB 이하여야 합니다.",
            )
        attachments.append(
            {
                "filename": filename,
                "content": base64.b64encode(content).decode("ascii"),
                "content_type": f"{content_type[0]}/{content_type[1]}",
            }
        )

    # 입력 검사를 통과한 발송 시도만 센다. 제한을 넘으면 보내지 않고 429를 돌려준다.
    limits = RateLimitRepository()
    try:
        wait_seconds = await limits.take(
            [
                RateLimitRule(
                    limits.private_key("contact", reply_to.lower()), CONTACT_SENDER_LIMIT, CONTACT_SENDER_WINDOW_SECONDS
                ),
                RateLimitRule("contact-minute", CONTACT_TOTAL_LIMIT, CONTACT_TOTAL_WINDOW_SECONDS),
                RateLimitRule("contact-day", CONTACT_DAILY_LIMIT, CONTACT_DAILY_WINDOW_SECONDS),
            ]
        )
    except RateLimitUnavailableError as error:
        raise HTTPException(
            status_code=503, detail="지금은 문의를 보낼 수 없습니다. 잠시 후 다시 시도해 주세요."
        ) from error
    if wait_seconds > 0:
        raise HTTPException(
            status_code=429,
            detail=f"보낼 수 있는 문의 수를 넘었습니다. {format_wait(wait_seconds)} 뒤에 다시 시도해 주세요.",
        )

    try:
        # 메일 발송은 끝날 때까지 기다리는 함수라서, 다른 요청이 멈추지 않게 따로 실행한다.
        await run_in_threadpool(
            MailService().send,
            CONTACT_RECIPIENT,
            "[MeetMooai] 홈페이지 문의",
            text=f"회신 이메일: {reply_to}\n\n{message}",
            reply_to=reply_to,
            attachments=attachments,
        )
    except MailConfigError as error:
        raise HTTPException(status_code=503, detail="서버에 메일 발송 설정이 되어 있지 않습니다.") from error
    except MailSendError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    return {"sent": True}
