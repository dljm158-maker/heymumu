class AuthEntity:
    """로그인한 사람의 권한 규칙."""

    def __init__(self):
        pass

    @staticmethod
    def is_admin(email: str, email_verified: bool, admin_email: str) -> bool:
        """관리자 메일(ADMIN_EMAIL)이 설정돼 있고, Supabase가 인증한 메일이 그것과 같을 때만 관리자다.
        팀·역할 같은 표의 값이나 프론트엔드가 보낸 값으로는 판단하지 않는다."""
        admin = admin_email.strip().lower()
        return bool(admin) and email_verified and email.strip().lower() == admin
