class AuthConstant:
    """로그인 규칙에 쓰는 고정값."""

    PASSWORD_MIN_LENGTH = 10
    PASSWORD_MAX_LENGTH = 72  # Supabase Auth(bcrypt)가 받는 최대 길이
    EMAIL_LINK_KINDS = ("first_visit", "forgot_password")
    EMAIL_LINK_TYPES = ("magiclink", "recovery")

    def __init__(self):
        pass
