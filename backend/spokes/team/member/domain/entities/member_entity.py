from spokes.team.member.domain.constants.member_constant import MemberConstant


class MemberEntity:
    """팀원 공간의 권한 규칙. role("타로" 등)은 담당 기능일 뿐 권한이 아니다."""

    def __init__(self):
        pass

    # 사무실(/office)과 공용 라운지(/lounge) 입장 판단은 여기 한 곳에서만 한다. 화면은 이 결과(can_enter_office)만 쓰고 팀 이름을 비교하지 않는다.
    # 나중에 "초대받은 프로젝트 멤버"로 바꿀 때도 이 규칙만 바꾼다. (docs/refactoring-todo.md 10절)
    @staticmethod
    def can_enter_office(team: str, is_admin: bool) -> bool:
        return is_admin or team.strip() == MemberConstant.OFFICE_TEAM
