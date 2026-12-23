from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import GoogleUser
from shared.auth.adapter.outbound.google_auth_adapter import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    VERIFIER_COOKIE,
    GoogleAuthConfigError,
    GoogleAuthService,
    GoogleLoginError,
    NotLoggedInError,
    SupabaseSession,
)
from shared.auth.adapter.outbound.auth_adapter import is_admin_email
from shared.auth.adapter.outbound.auth_adapter import LoginError
from shared.auth.use_cases.interactors.auth_interactor import AdminSession, AuthAccessError, AuthInteractor, MemberSession

# Supabase를 통한 구글 로그인(관리자와 명단 회원만 받는다)과 로그인 확인·로그아웃. 요청을 받아 서비스를 호출하고 응답(이동·쿠키)을 돌려준다.
router = APIRouter(prefix="/auth")


@router.get("/google/login")
def start_google_login() -> RedirectResponse:
    service = GoogleAuthService()
    try:
        login_url, verifier = service.build_login_url()
    except GoogleAuthConfigError:
        return RedirectResponse(service.login_result_url("failed"), status_code=303)
    response = RedirectResponse(login_url, status_code=303)
    service.set_verifier_cookie(response, verifier)
    return response


@router.get("/google/callback")
async def finish_google_login(
    request: Request, code: str | None = None, error: str | None = None
) -> RedirectResponse:
    service = GoogleAuthService()
    try:
        session = await service.exchange_code(code, request.cookies.get(VERIFIER_COOKIE), error)
        # 관리자는 /admin, 명단 회원은 /office/roles(역할을 고르는 오피스). 명단에 없으면 쿠키를 주지 않고 Supabase 세션도 끝낸다.
        try:
            target = await AuthInteractor().google_login_target(session)
        except LoginError as login_error:
            raise GoogleLoginError("not_member" if login_error.message == "not_member" else "failed") from login_error
        except AuthAccessError as access_error:
            raise GoogleLoginError("failed") from access_error
    except GoogleLoginError as login_error:
        response = RedirectResponse(service.login_result_url(login_error.reason), status_code=303)
        service.clear_verifier_cookie(response)
        return response
    response = RedirectResponse(service.login_result_url(None, target == "admin"), status_code=303)
    service.clear_verifier_cookie(response)
    service.set_session_cookies(response, session)
    return response


@router.get("/me", response_model=GoogleUser)
async def get_me(request: Request, response: Response):
    service = GoogleAuthService()
    try:
        user, renewed = await service.get_current_user(
            request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE)
        )
    except GoogleAuthConfigError as config_error:
        raise HTTPException(status_code=503, detail="서버에 Supabase 설정이 없습니다.") from config_error
    except NotLoggedInError:
        unauthorized = JSONResponse({"detail": "로그인이 필요합니다."}, status_code=401)
        service.clear_session_cookies(unauthorized)
        return unauthorized
    if renewed is not None:
        service.set_session_cookies(response, renewed)
    user.is_admin = is_admin_email(user.email, user.email_verified)
    return user


def _deny(error: AuthAccessError) -> HTTPException:
    return HTTPException(status_code=error.status_code, detail=error.message, headers={"Cache-Control": "no-store"})


def _keep_session(response: Response, renewed: SupabaseSession | None) -> None:
    if renewed is not None:
        GoogleAuthService().set_session_cookies(response, renewed)
    response.headers["Cache-Control"] = "no-store"


# 관리자 API 공통 검사. 라우터에 dependencies=[Depends(require_admin)]로 걸면 그 라우터의 모든 주소에 적용된다.
# 비로그인 401, 관리자가 아니면 403. 통과하면 request.state.admin에 세션을 담고, 응답은 캐시하지 않게 한다.
async def require_admin(request: Request, response: Response) -> AdminSession:
    try:
        admin = await AuthInteractor().require_admin(request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE))
    except AuthAccessError as error:
        raise _deny(error) from error
    _keep_session(response, admin.renewed)
    request.state.admin = admin
    return admin


# 팀원 공간 공통 검사: 관리자 또는 명단 회원. 비로그인 401, 명단 밖 403, 비밀번호 설정 전 403.
async def require_member(request: Request, response: Response) -> MemberSession:
    return await _member(request, response, allow_password_unset=False)


# My Page 전용: 비밀번호 설정 전인 명단 회원도 통과한다.
async def require_member_setup(request: Request, response: Response) -> MemberSession:
    return await _member(request, response, allow_password_unset=True)


async def _member(request: Request, response: Response, allow_password_unset: bool) -> MemberSession:
    try:
        member = await AuthInteractor().require_member(
            request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE), allow_password_unset
        )
    except AuthAccessError as error:
        raise _deny(error) from error
    _keep_session(response, member.renewed)
    request.state.member = member
    return member


@router.post("/logout")
async def logout(request: Request) -> JSONResponse:
    service = GoogleAuthService()
    await service.logout(request.cookies.get(ACCESS_COOKIE))
    response = JSONResponse({"logged_out": True})
    service.clear_session_cookies(response)
    return response
