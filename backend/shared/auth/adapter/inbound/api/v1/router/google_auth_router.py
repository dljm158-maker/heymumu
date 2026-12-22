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
)
from shared.auth.adapter.outbound.auth_adapter import is_admin_email
from shared.auth.use_cases.interactors.auth_interactor import AdminAccessError, AdminSession, AuthInteractor

# Supabase를 통한 구글 로그인(관리자 메일만 받는다)과 로그인 확인·로그아웃. 요청을 받아 서비스를 호출하고 응답(이동·쿠키)을 돌려준다.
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
        # 구글 로그인은 관리자 메일만 받는다. 다른 메일이면 쿠키를 주지 않고 Supabase 세션도 끝낸다.
        try:
            user, _, _ = await service.get_current_session(session.access_token, None)
        except NotLoggedInError as not_logged_in:
            raise GoogleLoginError("failed") from not_logged_in
        if not is_admin_email(user.email, user.email_verified):
            await service.logout(session.access_token)
            raise GoogleLoginError("not_admin")
    except GoogleLoginError as login_error:
        response = RedirectResponse(service.login_result_url(login_error.reason), status_code=303)
        service.clear_verifier_cookie(response)
        return response
    response = RedirectResponse(service.login_result_url(None, True), status_code=303)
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


# 관리자 API 공통 검사. 라우터에 dependencies=[Depends(require_admin)]로 걸면 그 라우터의 모든 주소에 적용된다.
# 비로그인 401, 관리자가 아니면 403. 통과하면 request.state.admin에 세션을 담고, 응답은 캐시하지 않게 한다.
async def require_admin(request: Request, response: Response) -> AdminSession:
    try:
        admin = await AuthInteractor().require_admin(request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE))
    except AdminAccessError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message, headers={"Cache-Control": "no-store"}) from error
    if admin.renewed is not None:
        GoogleAuthService().set_session_cookies(response, admin.renewed)
    response.headers["Cache-Control"] = "no-store"
    request.state.admin = admin
    return admin


@router.post("/logout")
async def logout(request: Request) -> JSONResponse:
    service = GoogleAuthService()
    await service.logout(request.cookies.get(ACCESS_COOKIE))
    response = JSONResponse({"logged_out": True})
    service.clear_session_cookies(response)
    return response
