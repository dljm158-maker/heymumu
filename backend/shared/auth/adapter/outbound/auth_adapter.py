import logging
import os

import httpx

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import SignupResult
from shared.auth.domain.entities.auth_entity import AuthEntity
from shared.auth.adapter.outbound.google_auth_adapter import FRONTEND_URL, REQUEST_TIMEOUT, SupabaseSession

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


# 이메일/비밀번호 로그인과 회원가입. 관리자 메일로 로그인하면 관리자, 다른 메일은 방문자다. (구글 로그인도 같은 기준)
class AuthService:

    def __init__(self):
        pass

    async def login(self, email: str, password: str) -> tuple[SupabaseSession, bool]:
        """Log in and return (session, is_admin). Raise LoginError with a Korean message."""
        body = await self._post("token", {"grant_type": "password"}, email, password)
        access_token, refresh_token = body.get("access_token"), body.get("refresh_token")
        user = body.get("user")
        if not isinstance(access_token, str) or not isinstance(refresh_token, str) or not isinstance(user, dict):
            raise LoginError(502, "Supabase 인증 서버에서 올바르지 않은 응답을 받았습니다.")
        # Supabase가 돌려준 인증된 메일이 관리자 메일이면 관리자, 아니면 방문자로 로그인한다.
        is_admin = is_admin_email(str(user.get("email") or ""), bool(user.get("email_confirmed_at")))
        return SupabaseSession(access_token=access_token, refresh_token=refresh_token), is_admin

    async def signup(self, email: str, password: str) -> SignupResult:
        """Create a visitor account. Raise LoginError with a Korean message."""
        # 이미 가입한 메일이어도 Supabase는 같은 응답을 준다. (누가 가입했는지 알아낼 수 없게)
        body = await self._post("signup", {"redirect_to": f"{FRONTEND_URL}/login"}, email, password)
        return SignupResult(confirmation_required=not body.get("access_token"))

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
