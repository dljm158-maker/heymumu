import logging
import os

import httpx

from shared.auth.domain.entities.auth_entity import AuthEntity
from shared.auth.adapter.outbound.google_auth_adapter import REQUEST_TIMEOUT, SupabaseSession
from shared.auth.adapter.outbound.repositories.auth_repository import RosterUnavailableError, supabase_rest_config

logger = logging.getLogger(__name__)

class LoginError(Exception):
    """화면에 보여 줄 한글 문구와 HTTP 상태 코드를 함께 담는다."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def get_admin_email() -> str:
    """관리자(홈페이지 주인)의 메일. 서버 설정 ADMIN_EMAIL만 쓴다. 없으면 빈 문자열이고, 그때는 아무도 관리자가 아니다."""
    return os.getenv("ADMIN_EMAIL", "").strip().lower()


def is_admin_email(email: str, email_verified: bool) -> bool:
    """Supabase가 인증한 메일이 ADMIN_EMAIL과 같을 때만 True."""
    return AuthEntity.is_admin(email, email_verified, get_admin_email())


# Supabase Auth 연결: 이메일/비밀번호 로그인, 팀원 인증 메일, 비밀번호 설정. 누가 들어올 수 있는지는 AuthInteractor가 정한다.
class AuthService:

    def __init__(self):
        pass

    async def login(self, email: str, password: str) -> tuple[SupabaseSession, str, bool]:
        """Log in and return (session, verified email, is_admin). Raise LoginError with a Korean message."""
        body = await self._post("token", {"grant_type": "password"}, email, password)
        access_token, refresh_token = body.get("access_token"), body.get("refresh_token")
        user = body.get("user")
        if not isinstance(access_token, str) or not isinstance(refresh_token, str) or not isinstance(user, dict):
            raise LoginError(502, "Supabase 인증 서버에서 올바르지 않은 응답을 받았습니다.")
        # Supabase가 돌려준 인증된 메일이 관리자 메일이면 관리자다. 그 밖의 사람은 AuthInteractor가 명단을 확인한다.
        verified_email = str(user.get("email") or "")
        is_admin = is_admin_email(verified_email, bool(user.get("email_confirmed_at")))
        return SupabaseSession(access_token=access_token, refresh_token=refresh_token), verified_email, is_admin

    # --- 팀원 인증 메일 (처음 오셨나요? / 비밀번호를 잊었어요) ---
    async def ensure_member_user(self, email: str) -> None:
        """명단 회원의 Supabase 로그인 계정이 없으면 만든다. (공개 회원가입을 꺼도 secret key로는 만들 수 있다)
        비밀번호 없이 만들고, 비밀번호 설정 전이라는 표시(app_metadata.password_set=false)를 남긴다."""
        url, headers = self._admin_config()
        response = await self._request(
            "POST",
            f"{url}/auth/v1/admin/users",
            headers,
            {"email": email, "email_confirm": True, "app_metadata": {"password_set": False}},
        )
        if response.is_success:
            return
        code = self._error_code(response)
        if response.status_code == 422 and code in ("email_exists", "user_already_exists", ""):
            return  # 이미 있으면 그대로 쓴다
        logger.warning("Supabase admin create user failed: HTTP %s code=%s", response.status_code, code)
        raise LoginError(502, "인증 메일을 보내지 못했습니다.")

    async def send_email_link(self, email: str, kind: str, redirect_to: str) -> None:
        """1회용 인증 메일을 보낸다. 처음 방문은 Magic Link, 비밀번호 찾기는 Reset Password 메일 양식을 쓴다."""
        url, key = self._public_config()
        if kind == "first_visit":
            path, payload = "otp", {"email": email, "create_user": False}
        else:
            path, payload = "recover", {"email": email}
        response = await self._request(
            "POST", f"{url}/auth/v1/{path}", {"apikey": key}, payload, params={"redirect_to": redirect_to}
        )
        if not response.is_success:
            logger.warning("Supabase email link failed (%s): HTTP %s code=%s", path, response.status_code, self._error_code(response))
            raise LoginError(502, "인증 메일을 보내지 못했습니다.")

    async def verify_email_link(self, token_hash: str, link_type: str) -> SupabaseSession:
        """메일 링크의 1회용 값으로 로그인 세션을 받는다."""
        url, key = self._public_config()
        response = await self._request(
            "POST", f"{url}/auth/v1/verify", {"apikey": key}, {"type": link_type, "token_hash": token_hash}
        )
        body = self._json(response)
        access_token, refresh_token = body.get("access_token"), body.get("refresh_token")
        if not response.is_success or not isinstance(access_token, str) or not isinstance(refresh_token, str):
            logger.warning("Supabase email link verify failed: HTTP %s", response.status_code)
            raise LoginError(401, "인증 링크가 만료되었거나 이미 사용되었습니다. 인증 메일을 다시 받아 주세요.")
        return SupabaseSession(access_token=access_token, refresh_token=refresh_token)

    # --- 비밀번호 설정 (My Page) ---
    async def update_password(self, access_token: str, password: str) -> None:
        url, key = self._public_config()
        response = await self._request(
            "PUT", f"{url}/auth/v1/user", {"apikey": key, "Authorization": f"Bearer {access_token}"}, {"password": password}
        )
        if not response.is_success:
            code = self._error_code(response)
            logger.warning("Supabase password update failed: HTTP %s code=%s", response.status_code, code)
            if code == "weak_password":
                raise LoginError(422, "비밀번호가 너무 쉽습니다. 더 길고 복잡하게 만들어 주세요.")
            if code == "same_password":
                raise LoginError(422, "지금 쓰는 비밀번호와 다른 비밀번호를 입력해 주세요.")
            if response.status_code == 401:
                raise LoginError(401, "로그인이 만료되었습니다. 인증 메일을 다시 받아 주세요.")
            raise LoginError(502, "비밀번호를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.")

    async def mark_password_set(self, user_id: str) -> None:
        """비밀번호 설정 완료를 app_metadata에 남긴다. (사용자가 직접 바꿀 수 없는 곳)"""
        url, headers = self._admin_config()
        response = await self._request(
            "PUT", f"{url}/auth/v1/admin/users/{user_id}", headers, {"app_metadata": {"password_set": True}}
        )
        if not response.is_success:
            logger.warning("Supabase app_metadata update failed: HTTP %s", response.status_code)
            raise LoginError(502, "비밀번호 설정 완료를 저장하지 못했습니다. 다시 시도해 주세요.")

    async def logout_everywhere(self, access_token: str) -> None:
        """모든 기기의 로그인을 끝낸다."""
        url, key = self._public_config()
        response = await self._request(
            "POST",
            f"{url}/auth/v1/logout",
            {"apikey": key, "Authorization": f"Bearer {access_token}"},
            None,
            params={"scope": "global"},
        )
        if not response.is_success and response.status_code != 401:
            logger.warning("Supabase global logout failed: HTTP %s", response.status_code)

    # --- Supabase 공통 ---
    def _public_config(self) -> tuple[str, str]:
        url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        key = (os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY") or "").strip()
        if not url or not key:
            raise LoginError(503, "서버에 Supabase URL과 publishable/anon key를 설정해 주세요.")
        return url, key

    def _admin_config(self) -> tuple[str, dict[str, str]]:
        try:
            return supabase_rest_config()
        except RosterUnavailableError as error:
            raise LoginError(503, "서버에 Supabase secret key를 설정해 주세요.") from error

    async def _request(
        self, method: str, url: str, headers: dict[str, str], payload: dict | None, params: dict[str, str] | None = None
    ) -> httpx.Response:
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                return await client.request(method, url, headers=headers, json=payload, params=params)
        except httpx.TimeoutException as error:
            raise LoginError(504, "Supabase 인증 요청 시간이 초과되었습니다.") from error
        except httpx.RequestError as error:
            raise LoginError(502, "Supabase 인증 서버에 연결할 수 없습니다.") from error

    def _json(self, response: httpx.Response) -> dict:
        try:
            body = response.json()
        except ValueError:
            return {}
        return body if isinstance(body, dict) else {}

    def _error_code(self, response: httpx.Response) -> str:
        body = self._json(response)
        return str(body.get("error_code") or body.get("code") or "")

    async def _post(self, path: str, params: dict[str, str], email: str, password: str) -> dict:
        url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        key = (os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY") or "").strip()
        if not url or not key:
            raise LoginError(503, "서버에 Supabase URL과 publishable/anon key를 설정해 주세요.")
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                response = await client.post(
                    f"{url}/auth/v1/{path}",
                    params=params,
                    headers={"apikey": key},
                    json={"email": email.strip(), "password": password},
                )
        except httpx.TimeoutException as error:
            raise LoginError(504, "Supabase 인증 요청 시간이 초과되었습니다.") from error
        except httpx.RequestError as error:
            raise LoginError(502, "Supabase 인증 서버에 연결할 수 없습니다.") from error
        try:
            body = response.json()
        except ValueError:
            body = {}
        if not isinstance(body, dict):
            body = {}
        if not response.is_success:
            raise self._error(response.status_code, body)
        return body

    def _error(self, status_code: int, body: dict) -> LoginError:
        # Supabase는 오류 코드를 error_code에, 문구를 msg에 담는다. 예전 형식(code/message)도 함께 읽는다.
        code = str(body.get("error_code") or body.get("code") or "")
        message = str(body.get("msg") or body.get("message") or "").lower()
        if code == "invalid_credentials" or message == "invalid login credentials":
            return LoginError(401, "이메일 또는 비밀번호가 올바르지 않습니다.")
        if code == "email_not_confirmed":
            return LoginError(403, "가입 확인 메일의 링크를 누른 뒤 로그인해 주세요.")
        if code in ("user_already_exists", "email_exists"):
            return LoginError(409, "이미 가입한 이메일입니다. 로그인해 주세요.")
        if code == "weak_password":
            return LoginError(422, "비밀번호가 너무 쉽습니다. 더 길고 복잡하게 만들어 주세요.")
        if code in ("email_address_invalid", "validation_failed"):
            return LoginError(422, "사용할 수 없는 이메일 주소입니다.")
        if code == "email_address_not_authorized":
            logger.warning("Supabase refused to send the confirmation mail: custom SMTP is not configured")
            return LoginError(503, "아직 가입 확인 메일을 보낼 수 없습니다. 홈페이지 관리자에게 문의해 주세요.")
        if status_code == 429:
            return LoginError(429, "요청이 많습니다. 잠시 후 다시 시도해 주세요.")
        logger.warning("Supabase auth request failed: HTTP %s code=%s", status_code, code)
        return LoginError(502, f"Supabase 인증 요청이 실패했습니다. (HTTP {status_code})")
