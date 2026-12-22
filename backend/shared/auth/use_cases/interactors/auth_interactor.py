from dataclasses import dataclass

from shared.auth.adapter.outbound.auth_adapter import get_admin_email, is_admin_email
from shared.auth.adapter.outbound.google_auth_adapter import (
    GoogleAuthConfigError,
    GoogleAuthService,
    NotLoggedInError,
    SupabaseSession,
)


class AdminAccessError(Exception):
    """관리자 확인 실패. 화면에 보여 줄 한글 문구와 HTTP 상태 코드를 담는다. (메일 정보는 넣지 않는다)"""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class AdminSession:
    email: str
    renewed: SupabaseSession | None  # 로그인이 새로 연장됐으면 쿠키를 바꿔 줘야 한다


class AuthInteractor:
    """관리자 API 공통 검사: 로그인 쿠키 → Supabase로 인증된 사용자 확인 → 관리자 규칙(AuthEntity)."""

    def __init__(self):
        pass

    async def require_admin(self, access_cookie: str | None, refresh_cookie: str | None) -> AdminSession:
        """Return the admin session. Raise AdminAccessError 401 (not logged in), 403 (not the admin) or 503."""
        admin_email = get_admin_email()
        if not admin_email:
            # 관리자를 확인할 수 없으면 아무도 들여보내지 않는다.
            raise AdminAccessError(503, "서버에 관리자 메일(ADMIN_EMAIL)이 설정되어 있지 않습니다.")
        try:
            user, _, renewed = await GoogleAuthService().get_current_session(access_cookie, refresh_cookie)
        except GoogleAuthConfigError as error:
            raise AdminAccessError(503, "서버에 Supabase 설정이 없습니다.") from error
        except NotLoggedInError as error:
            raise AdminAccessError(401, "로그인이 필요합니다.") from error
        if not is_admin_email(user.email, user.email_verified):
            raise AdminAccessError(403, "관리자만 쓸 수 있는 기능입니다.")
        return AdminSession(email=admin_email, renewed=renewed)
