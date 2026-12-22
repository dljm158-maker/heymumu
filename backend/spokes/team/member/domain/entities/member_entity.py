from spokes.team.member.domain.constants.member_constant import MemberConstant


class MemberEntity:
    """팀원 공간의 권한 규칙. role("타로" 등)은 담당 기능일 뿐 권한이 아니다."""

    def __init__(self):
        pass

    @staticmethod
    def can_enter_office(team: str, is_admin: bool) -> bool:
        return is_admin or team.strip() == MemberConstant.OFFICE_TEAM
