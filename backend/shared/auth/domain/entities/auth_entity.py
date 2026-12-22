from shared.auth.domain.constants.auth_constant import AuthConstant


class AuthEntity:
    """로그인한 사람의 권한 규칙."""

    def __init__(self):
        pass

    @staticmethod
    def normalize_email(email: str) -> str:
        """빈칸을 없애고 소문자로 바꾼다. 명단 비교는 항상 이 값으로 한다."""
        return email.strip().lower()

    @staticmethod
    def is_admin(email: str, email_verified: bool, admin_email: str) -> bool:
        """관리자 메일(ADMIN_EMAIL)이 설정돼 있고, Supabase가 인증한 메일이 그것과 같을 때만 관리자다.
        팀·역할 같은 표의 값이나 프론트엔드가 보낸 값으로는 판단하지 않는다."""
        admin = AuthEntity.normalize_email(admin_email)
        return bool(admin) and email_verified and AuthEntity.normalize_email(email) == admin

    @staticmethod
    def is_valid_new_password(password: str) -> bool:
        return AuthConstant.PASSWORD_MIN_LENGTH <= len(password) <= AuthConstant.PASSWORD_MAX_LENGTH
