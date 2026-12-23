class AuthConstant:
    """로그인 규칙에 쓰는 고정값."""

    PASSWORD_MIN_LENGTH = 10
    PASSWORD_MAX_LENGTH = 72  # Supabase Auth(bcrypt)가 받는 최대 길이

    # 비밀번호 로그인을 잇달아 실패할 수 있는 횟수. 메일마다 센다.
    # Microsoft Entra와 Auth0의 기본값이 10번이고, 15분에 10번이면 OWASP ASVS의 상한(계정 하나에 시간당 100번)보다 낮다.
    LOGIN_FAILURE_LIMIT = 10
    LOGIN_FAILURE_WINDOW_SECONDS = 15 * 60

    # 메일로 보내는 로그인 번호. 번호는 Supabase가 만들고 확인한다.
    CODE_LENGTH = 6  # Supabase > Authentication > Sign In / Providers > Email > Email OTP Length와 같아야 한다
    CODE_RESEND_SECONDS = 60  # Supabase도 같은 사람에게 60초에 한 번만 보낸다
    CODE_REQUEST_LIMIT = 5  # 메일 하나로 한 시간에 요청할 수 있는 횟수
    CODE_REQUEST_WINDOW_SECONDS = 60 * 60
    CODE_ATTEMPT_LIMIT = 5  # 메일 하나로 10분에 번호를 확인할 수 있는 횟수
    CODE_ATTEMPT_WINDOW_SECONDS = 10 * 60

    def __init__(self):
        pass
