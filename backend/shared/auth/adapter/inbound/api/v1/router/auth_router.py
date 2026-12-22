from fastapi import APIRouter, HTTPException, Response

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import LoginRequest, LoginResult, SignupRequest, SignupResult
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService
from shared.auth.adapter.outbound.auth_adapter import LoginError, AuthService

# 방문자의 이메일/비밀번호 로그인과 회원가입. 관리자는 google_auth_controller.py의 구글 로그인으로 들어온다.
router = APIRouter()


@router.get("/login")
def get_login():
    return {"message": "login endpoint OK"}


@router.post("/auth/login", response_model=LoginResult)
async def login(request: LoginRequest, response: Response) -> LoginResult:
    try:
        session = await AuthService().login(request.email, request.password)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    GoogleAuthService().set_session_cookies(response, session)
    return LoginResult(authenticated=True)


@router.post("/auth/signup", response_model=SignupResult)
async def signup(request: SignupRequest) -> SignupResult:
    try:
        return await AuthService().signup(request.email, request.password)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
