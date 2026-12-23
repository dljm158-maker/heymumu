from spokes.team.member.domain.constants.member_constant import MemberConstant


class MemberEntity:
    """팀원 공간의 권한 규칙. role("타로" 등)은 담당 기능일 뿐 권한이 아니다."""

    def __init__(self):
        pass

    # 사무실(/office)과 공용 라운지(/lounge) 입장 판단은 여기 한 곳에서만, 서로 따로 한다. 화면은 이 결과만 쓰고 팀 이름을 비교하지 않는다.
    # 역할을 고르는 오피스(/office/roles)와 주소록은 사무실 규칙을 따른다. 메일은 관리자만 쓴다. 비밀번호 설정 전이면 어디에도 들어갈 수 없다.
    # 팀은 users 표의 team 값이다. 화면에서 고른 역할은 여기에 쓰지 않는다. (docs/refactoring-todo.md 10절)
    @staticmethod
    def can_enter_office(team: str, is_admin: bool, password_set: bool) -> bool:
        return password_set and (is_admin or team.strip() == MemberConstant.OFFICE_TEAM)

    @staticmethod
    def can_enter_lounge(in_roster: bool, is_admin: bool, password_set: bool) -> bool:
        return password_set and (is_admin or in_roster)
