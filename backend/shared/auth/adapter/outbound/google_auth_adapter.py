import base64
import hashlib
import logging
import os
import secrets
from dataclasses import dataclass
from urllib.parse import urlencode

import httpx
from fastapi import Response

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import GoogleUser

logger = logging.getLogger(__name__)

# 브라우저는 프론트엔드 주소(/api/...)로만 백엔드를 부른다. 그래서 쿠키도 이 주소 기준으로 저장된다.
# Supabase → Authentication → URL Configuration → Redirect URLs 에 CALLBACK_URL이 글자 그대로 있어야 한다.
# 배포 서버에서는 환경변수 FRONTEND_URL에 홈페이지 주소를 넣는다. (예: https://www.meetmooai.com)
FRONTEND_URL = os.getenv("FRONTEND_URL", "").strip().rstrip("/") or "http://localhost:5173"
CALLBACK_URL = f"{FRONTEND_URL}/api/auth/google/callback"

VERIFIER_COOKIE = "google_code_verifier"  # 로그인 시작~돌아오기 사이에만 쓰는 1회용 보안값(PKCE)
ACCESS_COOKIE = "sb_access_token"
REFRESH_COOKIE = "sb_refresh_token"
VERIFIER_MAX_AGE = 10 * 60  # 10분
SESSION_MAX_AGE = 7 * 24 * 60 * 60  # 7일 (짧게 끝나는 access token은 refresh token으로 새로 받는다)
REQUEST_TIMEOUT = 10.0


class GoogleAuthConfigError(Exception):
    """SUPABASE_URL 또는 SUPABASE_PUBLISHABLE_KEY가 없다."""


class GoogleLoginError(Exception):
    """구글 로그인을 끝내지 못했다. reason은 화면 안내용 짧은 코드(cancelled, failed, not_admin)다."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


class NotLoggedInError(Exception):
    """로그인 쿠키가 없거나 더는 쓸 수 없다."""


@dataclass
class SupabaseSession:
    access_token: str
    refresh_token: str


# Supabase를 통해 구글 로그인을 처리한다. 토큰은 HttpOnly 쿠키에만 두고 응답·로그에 내보내지 않는다.
# 구글 로그인은 관리자 메일만 받는다. 관리자 메일인지는 google_auth_router.py가 확인한다.
# 쿠키와 로그인 확인·로그아웃은 방문자 로그인(auth_service.py)도 함께 쓴다.
class GoogleAuthService:

    def __init__(self):
        pass

    def _config(self) -> tuple[str, str]:
        url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        key = (os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY") or "").strip()
        if not url or not key:
            raise GoogleAuthConfigError()
        return url, key

    def build_login_url(self) -> tuple[str, str]:
        """Return (Supabase Google login URL, PKCE code verifier)."""
        url, _ = self._config()
        verifier = secrets.token_urlsafe(64)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        query = urlencode(
            {
                "provider": "google",
                "redirect_to": CALLBACK_URL,
                "scopes": "openid email profile",
                "code_challenge": challenge,
                "code_challenge_method": "s256",
            }
        )
        return f"{url}/auth/v1/authorize?{query}", verifier

    async def exchange_code(self, code: str | None, verifier: str | None, error: str | None) -> SupabaseSession:
        """Swap the one-time code for a session. Raise GoogleLoginError with a short reason."""
        if error:
            # 구글 화면에서 '취소'를 누르면 access_denied로 돌아온다.
            raise GoogleLoginError("cancelled" if error == "access_denied" else "failed")
        if not code or not verifier:
            raise GoogleLoginError("failed")
        try:
            url, key = self._config()
        except GoogleAuthConfigError as config_error:
            raise GoogleLoginError("failed") from config_error
        body = await self._post_token(url, key, "pkce", {"auth_code": code, "code_verifier": verifier})
        if body is None:
            raise GoogleLoginError("failed")
        return body

    async def get_current_user(
        self, access_token: str | None, refresh_token: str | None
    ) -> tuple[GoogleUser, SupabaseSession | None]:
        """Return the user and, if the session was renewed, the new session to store."""
        user, _, renewed = await self.get_current_session(access_token, refresh_token)
        return user, renewed

    async def get_current_session(
        self, access_token: str | None, refresh_token: str | None
    ) -> tuple[GoogleUser, str, SupabaseSession | None]:
        """Return the user, a usable access token, and the renewed session to store (or None)."""
        if not access_token and not refresh_token:
            raise NotLoggedInError()
        url, key = self._config()

        if access_token:
            user = await self._fetch_user(url, key, access_token)
            if user is not None:
                return user, access_token, None

        # access token이 만료됐으면 refresh token으로 한 번만 새로 받는다.
        if not refresh_token:
            raise NotLoggedInError()
        session = await self._post_token(url, key, "refresh_token", {"refresh_token": refresh_token})
        if session is None:
            raise NotLoggedInError()
        user = await self._fetch_user(url, key, session.access_token)
        if user is None:
            raise NotLoggedInError()
        return user, session.access_token, session

    async def logout(self, access_token: str | None) -> None:
        """End the session on Supabase too. Cookies are cleared by the caller even if this fails."""
        if not access_token:
            return
        try:
            url, key = self._config()
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                await client.post(
                    f"{url}/auth/v1/logout",
                    headers={"apikey": key, "Authorization": f"Bearer {access_token}"},
                )
        except (GoogleAuthConfigError, httpx.HTTPError):
            logger.warning("Supabase logout request failed")

    def login_result_url(self, reason: str | None, is_admin: bool = False) -> str:
        """Where the browser goes after Google login: the admin page (admin) or the role office (team member) on success,
        the login page with a short code on failure."""
        if reason is None:
            return f"{FRONTEND_URL}/admin" if is_admin else f"{FRONTEND_URL}/office/roles"
        return f"{FRONTEND_URL}/login?{urlencode({'google_error': reason})}"

    # --- 쿠키 ---
    def set_verifier_cookie(self, response: Response, verifier: str) -> None:
        self._set_cookie(response, VERIFIER_COOKIE, verifier, VERIFIER_MAX_AGE)

    def clear_verifier_cookie(self, response: Response) -> None:
        response.delete_cookie(VERIFIER_COOKIE, path="/", httponly=True, samesite="lax", secure=self._secure())

    def set_session_cookies(self, response: Response, session: SupabaseSession) -> None:
        self._set_cookie(response, ACCESS_COOKIE, session.access_token, SESSION_MAX_AGE)
        self._set_cookie(response, REFRESH_COOKIE, session.refresh_token, SESSION_MAX_AGE)

    def clear_session_cookies(self, response: Response) -> None:
        for name in (ACCESS_COOKIE, REFRESH_COOKIE):
            response.delete_cookie(name, path="/", httponly=True, samesite="lax", secure=self._secure())

    def _secure(self) -> bool:
        # 로컬(http)에서는 Secure를 켤 수 없다. https 주소로 배포하면 자동으로 켜진다.
        return FRONTEND_URL.startswith("https://")

    def _set_cookie(self, response: Response, name: str, value: str, max_age: int) -> None:
        response.set_cookie(
            name, value, max_age=max_age, path="/", httponly=True, samesite="lax", secure=self._secure()
        )

    # --- Supabase 호출 ---
    async def _post_token(self, url: str, key: str, grant_type: str, payload: dict) -> SupabaseSession | None:
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                response = await client.post(
                    f"{url}/auth/v1/token",
                    params={"grant_type": grant_type},
                    headers={"apikey": key},
                    json=payload,
                )
        except httpx.HTTPError:
            logger.warning("Supabase token request failed (grant_type=%s): network error", grant_type)
            return None
        if not response.is_success:
            # 응답 본문에는 민감한 값이 있을 수 있으므로 상태 코드만 남긴다.
            logger.warning("Supabase token request failed (grant_type=%s): HTTP %s", grant_type, response.status_code)
            return None
        try:
            body = response.json()
        except ValueError:
            return None
        access_token = body.get("access_token") if isinstance(body, dict) else None
        refresh_token = body.get("refresh_token") if isinstance(body, dict) else None
        if not isinstance(access_token, str) or not isinstance(refresh_token, str):
            return None
        return SupabaseSession(access_token=access_token, refresh_token=refresh_token)

    async def _fetch_user(self, url: str, key: str, access_token: str) -> GoogleUser | None:
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                response = await client.get(
                    f"{url}/auth/v1/user",
                    headers={"apikey": key, "Authorization": f"Bearer {access_token}"},
                )
        except httpx.HTTPError:
            logger.warning("Supabase user request failed: network error")
            return None
        if not response.is_success:
            return None
        try:
            body = response.json()
        except ValueError:
            return None
        if not isinstance(body, dict) or not isinstance(body.get("email"), str):
            return None
        metadata = body.get("user_metadata") if isinstance(body.get("user_metadata"), dict) else {}
        app_metadata = body.get("app_metadata") if isinstance(body.get("app_metadata"), dict) else {}
        name = metadata.get("full_name") or metadata.get("name") or body["email"]
        picture = metadata.get("avatar_url") or metadata.get("picture")
        return GoogleUser(
            name=str(name),
            email=body["email"],
            picture=picture if isinstance(picture, str) else None,
            email_verified=bool(body.get("email_confirmed_at")),
            user_id=str(body.get("id") or ""),
            password_set=app_metadata.get("password_set") is True,
        )
