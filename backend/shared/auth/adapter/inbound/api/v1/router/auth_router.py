from fastapi import APIRouter, HTTPException, Response

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import (
    EmailConfirmRequest,
    EmailConfirmResult,
    EmailLinkRequest,
    EmailLinkResult,
    LoginRequest,
    LoginResult,
)
from shared.auth.adapter.outbound.auth_adapter import LoginError
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService
from shared.auth.use_cases.interactors.auth_interactor import AuthAccessError, AuthInteractor

# 이메일/비밀번호 로그인과 팀원 인증 메일. 관리자 메일이면 관리자(is_admin=True), 명단 회원은 팀원으로 로그인한다.
# 명단에 없는 사람은 로그인할 수 없고, 공개 회원가입은 받지 않는다.
router = APIRouter()


@router.get("/login")
def get_login():
    return {"message": "login endpoint OK"}


@router.post("/auth/login", response_model=LoginResult)
async def login(request: LoginRequest, response: Response) -> LoginResult:
    try:
        session, is_admin = await AuthInteractor().login(request.email, request.password)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    GoogleAuthService().set_session_cookies(response, session)
    return LoginResult(authenticated=True, is_admin=is_admin)


# 공개 회원가입은 닫았다. 명단 회원은 '처음 오셨나요?'(POST /auth/first-visit)로 계정을 만든다.
@router.post("/auth/signup")
def signup():
    raise HTTPException(status_code=403, detail="회원가입은 받지 않습니다. 팀원은 '처음 오셨나요?'로 시작해 주세요.")


# 처음 오셨나요? 명단에 있는 메일에만 1회용 인증 메일을 보낸다. 응답은 명단에 있든 없든 같다.
@router.post("/auth/first-visit", response_model=EmailLinkResult)
async def first_visit(request: EmailLinkRequest) -> EmailLinkResult:
    await AuthInteractor().send_email_link(request.email, "first_visit")
    return EmailLinkResult(accepted=True)


# 비밀번호를 잊었어요. 처음 오셨나요?와 같은 방식(1회용 인증 메일)이다.
@router.post("/auth/forgot-password", response_model=EmailLinkResult)
async def forgot_password(request: EmailLinkRequest) -> EmailLinkResult:
    await AuthInteractor().send_email_link(request.email, "forgot_password")
    return EmailLinkResult(accepted=True)


# 인증 메일 링크 확인. 프론트엔드 /auth/confirm 화면이 링크의 1회용 값을 보내면 로그인 쿠키를 준다. (그다음 /mypage)
@router.post("/auth/email/confirm", response_model=EmailConfirmResult)
async def confirm_email(request: EmailConfirmRequest, response: Response) -> EmailConfirmResult:
    try:
        session = await AuthInteractor().confirm_email_link(request.token_hash, request.type)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    except AuthAccessError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    GoogleAuthService().set_session_cookies(response, session)
    response.headers["Cache-Control"] = "no-store"
    return EmailConfirmResult(authenticated=True)
