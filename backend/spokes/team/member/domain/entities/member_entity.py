from spokes.team.member.domain.constants.member_constant import MemberConstant


class MemberEntity:
    """팀원 공간의 권한 규칙. role("타로" 등)은 담당 기능일 뿐 권한이 아니다."""

    def __init__(self):
        pass

    # 사무실(/office)과 공용 라운지(/lounge) 입장 판단은 여기 한 곳에서만, 서로 따로 한다. 화면은 이 결과만 쓰고 팀 이름을 비교하지 않는다.
    # 주소록과 메일 관리 화면은 사무실에서 쓰는 도구라 사무실 규칙을 따른다. 비밀번호 설정 전이면 어디에도 들어갈 수 없다.
    # 나중에 "초대받은 프로젝트 멤버"로 바꿀 때도 이 규칙만 바꾼다. (docs/refactoring-todo.md 10절)
    @staticmethod
    def can_enter_office(team: str, is_admin: bool, password_set: bool) -> bool:
        return password_set and (is_admin or team.strip() == MemberConstant.OFFICE_TEAM)

    @staticmethod
    def can_enter_lounge(in_roster: bool, is_admin: bool, password_set: bool) -> bool:
        return password_set and (is_admin or in_roster)
