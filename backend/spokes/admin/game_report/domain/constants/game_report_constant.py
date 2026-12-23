class GameReportConstant:
    """게임 개발 보고서 규칙에 쓰는 고정값."""

    # 표의 CHECK(docs/supabase-setup.sql)와 같아야 한다.
    BODY_MAX_LENGTH = 20000
    # 저장 토큰(GAME_REPORT_TOKEN)이 이보다 짧으면 저장을 받지 않는다.
    TOKEN_MIN_LENGTH = 32

    def __init__(self):
        pass
