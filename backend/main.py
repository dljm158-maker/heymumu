import base64
import binascii
import logging
import os
import re
import threading
import time
from collections import deque
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from Launcher.feature.controller.feature_controller import router as feature_router
from Launcher.login.controller.google_auth_controller import router as google_auth_router
from Launcher.mail.service.mail_service import MailConfigError, MailSendError, MailService
from seoul.controller.cctv_controller import router as cctv_router
from titanic.controller.titanic_controller import router as titanic_router

load_dotenv(Path(__file__).with_name(".env"))

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_API_KEY = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv(
    "SUPABASE_ANON_KEY", ""
)

# 문의 메일 받는 주소 (backend/.env). 발송은 Resend(Launcher/mail/service/mail_service.py)로 한다.
CONTACT_RECIPIENT = os.getenv("CONTACT_RECIPIENT", "dljm158@gmail.com")

EMAIL_PATTERN = re.compile(r"[^@\s]+@[^@\s]+\.[^@\s]+")
CONTACT_MAX_ATTACHMENTS = 3
# 첨부 합계 한도. Vercel은 요청 하나를 약 4.5MB까지만 받고, base64로 보내면 크기가 약 1.33배가 되므로 3MB로 둔다.
CONTACT_MAX_TOTAL_ATTACHMENT_BYTES = 3 * 1024 * 1024
# 문의 메일 발송 제한: 모든 방문자를 합쳐 1분(60초)에 5통까지
CONTACT_RATE_LIMIT = 5
CONTACT_RATE_WINDOW_SECONDS = 60
contact_send_times: deque[float] = deque()
contact_rate_lock = threading.Lock()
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
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# 타이타닉 API (backend/titanic/controller)
app.include_router(titanic_router)

# 피처 작업 API (backend/Launcher/feature/controller)
app.include_router(feature_router)

# 서울 CCTV 배분 조건 확인 API (backend/seoul/controller)
app.include_router(cctv_router)

# 구글 로그인 API - Supabase 경유 (backend/Launcher/login/controller)
app.include_router(google_auth_router)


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

# 1. 국가별 수도 데이터
CAPITALS = {
    "한국": "서울",
    "대한민국": "서울",
    "미국": "워싱턴 D.C.",
    "일본": "도쿄",
    "중국": "베이징",
    "프랑스": "파리",
    "영국": "런던",
    "독일": "베를린",
    "러시아": "모스크바"
}

# 2. 태양계 행성 순서 데이터
PLANETS = {
    "수성": "첫 번째",
    "금성": "두 번째",
    "지구": "세 번째",
    "화성": "네 번째",
    "목성": "다섯 번째",
    "토성": "여섯 번째",
    "천왕성": "일곱 번째",
    "해왕성": "여덟 번째"
}

# 3. 수도 질문 정규식
CAPITAL_QUESTION = re.compile(
    r"(대한민국|한국|미국|일본|중국|프랑스|영국|독일|러시아)"
    r"(?:\s*의)?\s*수도"
    r"(?:\s*[는가])?\s*"
    r"(?:어디(?:야|예요|인가요|입니까|인지\s*알려\s*줘)?|"
    r"뭐(?:야|예요|죠)?|알려\s*줘)?\s*[?!.]*"
)

# 4. 행성 질문 정규식
PLANET_QUESTION = re.compile(
    r"^\s*(수성|금성|지구|화성|목성|토성|천왕성|해왕성)"
    r"\s*(?:은|는)?\s*"
    r"(?:태양계\s*의?\s*)?"
    r"몇\s*번째\s*행성"
    r"\s*(?:이야|예요|이에요|인가요|입니까)?"
    r"\s*[?!.]*\s*$"
)

# 5. 질문 데이터 모델
class Question(BaseModel):
    question: str


class LoginCredentials(BaseModel):
    email: str
    password: str


class ContactAttachment(BaseModel):
    filename: str = Field(min_length=1, max_length=200)
    content_base64: str


class ContactMessage(BaseModel):
    reply_to: str = Field(max_length=254)
    message: str = Field(max_length=5000)
    attachments: list[ContactAttachment] = Field(
        default_factory=list, max_length=CONTACT_MAX_ATTACHMENTS
    )


# 문의 메일 발송
@app.post("/contact")
def send_contact_mail(contact: ContactMessage):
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
    with contact_rate_lock:
        now = time.monotonic()
        while contact_send_times and now - contact_send_times[0] >= CONTACT_RATE_WINDOW_SECONDS:
            contact_send_times.popleft()
        if len(contact_send_times) >= CONTACT_RATE_LIMIT:
            wait_seconds = int(CONTACT_RATE_WINDOW_SECONDS - (now - contact_send_times[0])) + 1
            raise HTTPException(
                status_code=429,
                detail=f"메일은 1분에 {CONTACT_RATE_LIMIT}통까지 보낼 수 있습니다. {wait_seconds}초 뒤 다시 시도해 주세요.",
            )
        contact_send_times.append(now)

    try:
        MailService().send(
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


# Supabase 이메일/비밀번호 로그인
@app.post("/auth/login")
async def login(credentials: LoginCredentials):
    if not SUPABASE_URL or not SUPABASE_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="서버에 Supabase URL과 publishable/anon key를 설정해 주세요.",
        )

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                f"{SUPABASE_URL}/auth/v1/token",
                params={"grant_type": "password"},
                headers={"apikey": SUPABASE_API_KEY},
                json={
                    "email": credentials.email,
                    "password": credentials.password,
                },
            )
    except httpx.TimeoutException as error:
        raise HTTPException(
            status_code=504,
            detail="Supabase 인증 요청 시간이 초과되었습니다.",
        ) from error
    except httpx.RequestError as error:
        raise HTTPException(
            status_code=502,
            detail="Supabase 인증 서버에 연결할 수 없습니다.",
        ) from error

    try:
        response_body = response.json()
    except ValueError:
        response_body = {}

    if response.is_success:
        if not isinstance(response_body, dict) or not response_body.get(
            "access_token"
        ):
            raise HTTPException(
                status_code=502,
                detail="Supabase 인증 서버에서 올바르지 않은 응답을 받았습니다.",
            )
        # 로그인 성공만으로는 관리자가 아니다. 사용자가 바꿀 수 없는 app_metadata.role이 admin이어야 한다.
        user = response_body.get("user")
        app_metadata = user.get("app_metadata") if isinstance(user, dict) else None
        if not isinstance(app_metadata, dict) or app_metadata.get("role") != "admin":
            raise HTTPException(
                status_code=403,
                detail="관리자 권한이 없는 계정입니다.",
            )
        return {"authenticated": True}

    error_code = (
        response_body.get("code", "")
        if isinstance(response_body, dict)
        else ""
    )
    error_message = (
        response_body.get("message", "")
        if isinstance(response_body, dict)
        else ""
    )

    if error_code == "invalid_credentials" or (
        isinstance(error_message, str)
        and error_message.lower() == "invalid login credentials"
    ):
        raise HTTPException(
            status_code=401,
            detail="이메일 또는 비밀번호가 올바르지 않습니다.",
        )

    if error_code == "email_not_confirmed":
        raise HTTPException(
            status_code=403,
            detail="이메일 인증을 완료한 뒤 로그인해 주세요.",
        )

    if response.status_code == 429:
        raise HTTPException(
            status_code=429,
            detail="로그인 시도가 많습니다. 잠시 후 다시 시도해 주세요.",
        )

    raise HTTPException(
        status_code=502,
        detail=f"Supabase 인증 요청이 실패했습니다. (HTTP {response.status_code})",
    )


# 6. 질문 처리 API
@app.post("/chat")
def chat(data: Question):

    question = data.question.strip()

    print("받은 질문:", repr(question))

    # 수도 질문 처리
    match = CAPITAL_QUESTION.fullmatch(question)

    if match:
        country = match.group(1)
        print("수도 질문 성공:", country)

        return {
            "answer": f"{CAPITALS[country]}입니다."
        }

    # 행성 질문 처리
    match = PLANET_QUESTION.fullmatch(question)

    if match:
        planet = match.group(1)
        print("행성 질문 성공:", planet)

        return {
            "answer": f"{PLANETS[planet]}입니다."
        }

    # 일치하는 질문이 없는 경우
    print("질문 매칭 실패")

    return {
        "answer": "해당 정보가 없습니다."
    }