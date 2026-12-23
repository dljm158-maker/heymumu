class MemberConstant:
    """팀 공간 규칙에 쓰는 고정값."""

    TEAMS = ("0팀", "1팀", "2팀", "3팀", "4팀")
    OFFICE_TEAM = "3팀"  # 사무실(/office)과 공용 라운지(/lounge)에 들어갈 수 있는 팀. 다른 팀은 나중에 연다

    def __init__(self):
        pass
