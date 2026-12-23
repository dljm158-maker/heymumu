from fastapi import APIRouter, HTTPException, Response

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import (
    LoginCodeRequest,
    LoginCodeResult,
    LoginCodeVerifyRequest,
    LoginCodeVerifyResult,
    LoginRequest,
    LoginResult,
)
from shared.auth.adapter.outbound.auth_adapter import LoginError
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService
from shared.auth.domain.constants.auth_constant import AuthConstant
from shared.auth.use_cases.interactors.auth_interactor import AuthAccessError, AuthInteractor

# 이메일/비밀번호 로그인과 메일 번호 로그인. 관리자 메일이면 관리자(is_admin=True), 명단 회원은 팀원으로 로그인한다.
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


# 공개 회원가입은 닫았다. 명단 회원의 계정은 로그인 번호를 처음 요청할 때(POST /auth/code) 만들어진다.
@router.post("/auth/signup")
def signup():
    raise HTTPException(status_code=403, detail="회원가입은 받지 않습니다. 팀원은 로그인 화면에서 번호를 받아 주세요.")


# 로그인 번호 요청 (처음 왔거나 비밀번호를 잊은 사람). 명단 회원의 메일에만 보내고, 응답은 누구에게나 같다.
@router.post("/auth/code", response_model=LoginCodeResult)
async def request_login_code(request: LoginCodeRequest) -> LoginCodeResult:
    try:
        wait = await AuthInteractor().request_login_code(request.email)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    return LoginCodeResult(accepted=True, code_length=AuthConstant.CODE_LENGTH, resend_after_seconds=wait)


# 로그인 번호 확인. 맞으면 로그인 쿠키를 준다. 그다음은 비밀번호를 정하는 화면(/mypage)만 쓸 수 있다.
@router.post("/auth/code/verify", response_model=LoginCodeVerifyResult)
async def verify_login_code(request: LoginCodeVerifyRequest, response: Response) -> LoginCodeVerifyResult:
    try:
        session = await AuthInteractor().verify_login_code(request.email, request.code)
    except (LoginError, AuthAccessError) as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    GoogleAuthService().set_session_cookies(response, session)
    response.headers["Cache-Control"] = "no-store"
    return LoginCodeVerifyResult(authenticated=True)
