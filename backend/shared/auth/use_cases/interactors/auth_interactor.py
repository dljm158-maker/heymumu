import logging
import math
import os
from dataclasses import dataclass

from shared.auth.adapter.outbound.auth_adapter import CODE_FAILED, AuthService, LoginError, get_admin_email, is_admin_email
from shared.auth.adapter.outbound.google_auth_adapter import (
    GoogleAuthConfigError,
    GoogleAuthService,
    NotLoggedInError,
    SupabaseSession,
)
from shared.auth.adapter.outbound.login_code_limit_adapter import LoginCodeLimitAdapter
from shared.auth.adapter.outbound.repositories.auth_repository import AuthRepository, RosterMember, RosterUnavailableError
from shared.auth.adapter.outbound.repositories.rate_limit_repository import (
    RateLimitRepository,
    RateLimitRule,
    RateLimitUnavailableError,
)
from shared.auth.domain.constants.auth_constant import AuthConstant
from shared.auth.domain.entities.auth_entity import AuthEntity

logger = logging.getLogger(__name__)

# 로그인 실패 문구는 하나로 쓴다. (명단에 없는 메일인지 비밀번호가 틀렸는지 알 수 없게)
LOGIN_FAILED = "이메일 또는 비밀번호가 올바르지 않습니다."
NOT_ALLOWED = "명단에 등록된 사람만 들어올 수 있습니다."


class AuthAccessError(Exception):
    """접근 거절. 화면에 보여 줄 한글 문구와 HTTP 상태 코드를 담는다. (메일·명단 정보는 넣지 않는다)"""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


@dataclass
class AdminSession:
    email: str
    renewed: SupabaseSession | None  # 로그인이 새로 연장됐으면 쿠키를 바꿔 줘야 한다


@dataclass
class MemberSession:
    """로그인한 관리자 또는 명단 회원."""

    is_admin: bool
    member_id: int | None  # 명단(users 표)의 번호. 관리자는 명단에서 못 찾으면 None. 권한 판단에는 쓰지 않는다
    name: str
    team: str
    role: str
    password_set: bool
    user_id: str
    access_token: str
    renewed: SupabaseSession | None


class AuthInteractor:
    """로그인과 접근 확인의 처리 순서. Supabase 연결은 adapter, 규칙은 domain(AuthEntity)이 맡는다."""

    def __init__(self):
        self._auth = AuthService()
        self._roster = AuthRepository()
        self._code_limit = LoginCodeLimitAdapter()
        self._rate_limit = RateLimitRepository()

    # --- 관리자 API 공통 검사 ---
    async def require_admin(self, access_cookie: str | None, refresh_cookie: str | None) -> AdminSession:
        """Return the admin session. Raise AuthAccessError 401 (not logged in), 403 (not the admin) or 503."""
        admin_email = get_admin_email()
        if not admin_email:
            # 관리자를 확인할 수 없으면 아무도 들여보내지 않는다.
            raise AuthAccessError(503, "서버에 관리자 메일(ADMIN_EMAIL)이 설정되어 있지 않습니다.")
        user, _, renewed = await self._current_user(access_cookie, refresh_cookie)
        if not is_admin_email(user.email, user.email_verified):
            raise AuthAccessError(403, "관리자만 쓸 수 있는 기능입니다.")
        return AdminSession(email=admin_email, renewed=renewed)

    # --- 로그인 확인 (GET /auth/me) ---
    async def current_login(self, access_cookie: str | None, refresh_cookie: str | None):
        """로그인한 사람. 비로그인 401, 명단 밖 403."""
        user, _, renewed = await self._current_user(access_cookie, refresh_cookie)
        user.is_admin = is_admin_email(user.email, user.email_verified)
        if not user.is_admin and (not user.email_verified or await self._find_member(user.email) is None):
            raise AuthAccessError(403, NOT_ALLOWED)
        return user, renewed

    # --- 팀원 공간 공통 검사 ---
    async def require_member(
        self, access_cookie: str | None, refresh_cookie: str | None, allow_password_unset: bool
    ) -> MemberSession:
        """관리자 또는 명단 회원만 통과. 비로그인 401, 명단 밖 403, 비밀번호 설정 전 403(allow_password_unset이 아니면)."""
        user, access_token, renewed = await self._current_user(access_cookie, refresh_cookie)
        if is_admin_email(user.email, user.email_verified):
            member = await self._admin_member()
            name = (member.name.strip() if member else "") or user.name
            return MemberSession(True, member.id if member else None, name, "", "", True, user.user_id, access_token, renewed)
        member = await self._find_member(user.email) if user.email_verified else None
        if member is None:
            raise AuthAccessError(403, NOT_ALLOWED)
        if not user.password_set and not allow_password_unset:
            raise AuthAccessError(403, "비밀번호를 먼저 설정해 주세요.")
        return MemberSession(
            False, member.id, member.name, member.team, member.role, user.password_set, user.user_id, access_token, renewed
        )

    # --- 이메일·비밀번호 로그인 ---
    async def login(self, email: str, password: str) -> tuple[SupabaseSession, bool]:
        """관리자는 그대로, 명단 회원은 last_login_at을 남기고 통과. 그 밖의 계정은 같은 실패 문구로 막는다.
        비밀번호를 확인하기 전에 먼저 세고, 로그인에 성공하면 지운다. 한꺼번에 많이 보내도 제한을 넘을 수 없다."""
        limit_key = await self._count_login_attempt(email)
        session, verified_email, is_admin = await self._auth.login(email, password)
        if is_admin:
            await self._clear_login_attempts(limit_key)
            return session, True
        member = await self._find_member_or_login_error(verified_email)
        if member is None:
            await GoogleAuthService().logout(session.access_token)
            raise LoginError(401, LOGIN_FAILED)
        await self._clear_login_attempts(limit_key)
        await self._roster.touch_last_login(member.id)
        return session, False

    # --- 구글 로그인 결과 ---
    async def google_login_target(self, session: SupabaseSession) -> str:
        """구글 로그인 후 갈 곳: 'admin' 또는 'member'. 명단에 없으면 세션을 끝내고 LoginError(403)."""
        user, _, _ = await self._current_user(session.access_token, None)
        if is_admin_email(user.email, user.email_verified):
            return "admin"
        member = await self._find_member_or_login_error(user.email) if user.email_verified else None
        if member is None:
            await GoogleAuthService().logout(session.access_token)
            raise LoginError(403, "not_member")
        await self._roster.touch_last_login(member.id)
        return "member"

    # --- 로그인 번호 (처음 왔거나 비밀번호를 잊은 사람) ---
    async def request_login_code(self, email: str) -> int:
        """명단 회원에게만 번호를 보내고, 다시 보낼 수 있을 때까지 남은 초를 돌려준다.
        명단에 없거나 발송에 실패해도 응답은 같다. (누가 명단에 있는지 알 수 없게) 실패는 메일 없이 로그에만 남긴다."""
        email = AuthEntity.normalize_email(email)
        wait = self._code_limit.resend_wait(email)
        if wait > 0:
            return wait
        if not self._code_limit.allow_request(email):
            raise LoginError(429, "번호를 너무 많이 요청했어요. 한 시간 뒤에 다시 시도해 주세요.")
        try:
            member = await self._find_code_member(email)
            if member is not None:
                await self._auth.ensure_member_user(member.email)
                await self._auth.send_login_code(member.email)
        except LoginError:
            logger.warning("login code was not sent")
        return AuthConstant.CODE_RESEND_SECONDS

    async def verify_login_code(self, email: str, code: str) -> SupabaseSession:
        """번호가 맞으면 로그인시키고, 새 비밀번호를 정하기 전 상태로 바꾼다. (비밀번호를 정해야 다른 화면에 들어간다)"""
        email = AuthEntity.normalize_email(email)
        code = "".join(letter for letter in code if letter in "0123456789")
        if len(code) != AuthConstant.CODE_LENGTH:
            raise LoginError(422, f"번호 {AuthConstant.CODE_LENGTH}자리를 모두 입력해 주세요.")
        if not self._code_limit.allow_attempt(email):
            raise LoginError(429, "번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요.")
        member = await self._find_code_member(email)
        if member is None:
            raise LoginError(401, CODE_FAILED)
        session = await self._auth.verify_login_code(member.email, code)
        user, _, _ = await self._current_user(session.access_token, None)
        if user.password_set:
            try:
                await self._auth.mark_password_set(user.user_id, False)
            except LoginError:
                await GoogleAuthService().logout(session.access_token)
                raise
        self._code_limit.clear_attempts(email)
        await self._roster.touch_last_login(member.id)
        return session

    # --- My Page 비밀번호 설정 ---
    async def set_password(self, member: MemberSession, password: str, password_confirm: str) -> None:
        """새 비밀번호를 저장하고, 설정 완료를 표시한 뒤 다른 기기에서만 로그아웃한다. 지금 로그인은 그대로 둔다."""
        if member.is_admin:
            raise LoginError(403, "관리자 계정의 비밀번호는 여기서 바꾸지 않습니다.")
        if password != password_confirm:
            raise LoginError(422, "두 비밀번호가 같지 않습니다.")
        if not AuthEntity.is_valid_new_password(password):
            raise LoginError(
                422,
                f"비밀번호는 {AuthConstant.PASSWORD_MIN_LENGTH}자 이상 {AuthConstant.PASSWORD_MAX_LENGTH}자 이하로 입력해 주세요.",
            )
        await self._auth.update_password(member.access_token, password)
        await self._auth.mark_password_set(member.user_id, True)
        await self._auth.logout_other_devices(member.access_token)

    # --- 내부 ---
    async def _count_login_attempt(self, email: str) -> str:
        """명단에 없는 메일도 똑같이 센다. (누가 명단에 있는지 알 수 없게)"""
        key = self._rate_limit.private_key("login", AuthEntity.normalize_email(email))
        rule = RateLimitRule(key, AuthConstant.LOGIN_FAILURE_LIMIT, AuthConstant.LOGIN_FAILURE_WINDOW_SECONDS)
        try:
            wait = await self._rate_limit.take([rule])
        except RateLimitUnavailableError as error:
            raise LoginError(503, "지금은 로그인을 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.") from error
        if wait > 0:
            minutes = math.ceil(wait / 60)
            raise LoginError(429, f"로그인을 여러 번 실패했어요. {minutes}분 뒤에 다시 시도해 주세요. Google 로그인은 지금도 쓸 수 있어요.")
        return key

    async def _clear_login_attempts(self, key: str) -> None:
        try:
            await self._rate_limit.clear(key)
        except RateLimitUnavailableError:
            # 지우지 못해도 시간이 지나면 풀리므로 로그인은 막지 않는다.
            logger.warning("login attempts were not cleared")

    async def _admin_member(self) -> RosterMember | None:
        """관리자 본인의 명단 정보. ADMIN_MEMBER_EMAIL로 이름과 번호(룸 자리)만 찾고 권한 판단에는 쓰지 않는다. 못 찾으면 None."""
        try:
            return await self._roster.find_member(os.getenv("ADMIN_MEMBER_EMAIL", ""))
        except RosterUnavailableError:
            # 명단을 못 읽었다고 관리자를 막지는 않는다.
            logger.warning("admin member was not loaded")
            return None

    async def _current_user(self, access_cookie: str | None, refresh_cookie: str | None):
        try:
            return await GoogleAuthService().get_current_session(access_cookie, refresh_cookie)
        except GoogleAuthConfigError as error:
            raise AuthAccessError(503, "서버에 Supabase 설정이 없습니다.") from error
        except NotLoggedInError as error:
            raise AuthAccessError(401, "로그인이 필요합니다.") from error

    async def _find_member(self, email: str) -> RosterMember | None:
        try:
            return await self._roster.find_member(email)
        except RosterUnavailableError as error:
            raise AuthAccessError(503, "명단을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.") from error

    async def _find_member_or_login_error(self, email: str) -> RosterMember | None:
        try:
            return await self._roster.find_member(email)
        except RosterUnavailableError as error:
            raise LoginError(503, "명단을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.") from error

    async def _find_code_member(self, email: str) -> RosterMember | None:
        """번호로 로그인할 수 있는 명단 회원. 관리자는 Google로만 로그인하므로 명단에 있어도 번호를 쓰지 않는다."""
        if is_admin_email(email, True):
            return None
        return await self._find_member_or_login_error(email)
