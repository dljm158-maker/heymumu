import logging
import os

import httpx

from shared.auth.adapter.inbound.api.v1.schema.auth_schema import SignupResult
from shared.auth.adapter.outbound.google_auth_adapter import FRONTEND_URL, REQUEST_TIMEOUT, GoogleAuthService, SupabaseSession

logger = logging.getLogger(__name__)

ADMIN_LOGIN_MESSAGE = "관리자 계정은 아래 Google 버튼으로 로그인해 주세요."


class LoginError(Exception):
    """화면에 보여 줄 한글 문구와 HTTP 상태 코드를 함께 담는다."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def get_admin_email() -> str:
    """관리자(홈페이지 주인)의 구글 메일. ADMIN_EMAIL을 쓰고, 없으면 문의 메일 받는 주소를 쓴다."""
    email = os.getenv("ADMIN_EMAIL", "").strip() or os.getenv("CONTACT_RECIPIENT", "dljm158@gmail.com")
    return email.strip().lower()


def is_admin_email(email: str) -> bool:
    admin_email = get_admin_email()
    return bool(admin_email) and email.strip().lower() == admin_email


# 방문자의 이메일/비밀번호 로그인과 회원가입. 관리자는 구글 로그인(GoogleAuthService)으로만 들어온다.
class AuthService:

    def __init__(self):
        pass

    async def login(self, email: str, password: str) -> SupabaseSession:
        """Log a visitor in. Raise LoginError with a Korean message."""
        body = await self._post("token", {"grant_type": "password"}, email, password)
        access_token, refresh_token = body.get("access_token"), body.get("refresh_token")
        user = body.get("user")
        if not isinstance(access_token, str) or not isinstance(refresh_token, str) or not isinstance(user, dict):
            raise LoginError(502, "Supabase 인증 서버에서 올바르지 않은 응답을 받았습니다.")
        # 관리자 계정은 비밀번호가 맞아도 로그인시키지 않는다. (관리자는 구글 로그인만)
        app_metadata = user.get("app_metadata")
        has_admin_role = isinstance(app_metadata, dict) and app_metadata.get("role") == "admin"
        if has_admin_role or is_admin_email(str(user.get("email") or email)):
            await GoogleAuthService().logout(access_token)
            raise LoginError(403, ADMIN_LOGIN_MESSAGE)
        return SupabaseSession(access_token=access_token, refresh_token=refresh_token)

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
