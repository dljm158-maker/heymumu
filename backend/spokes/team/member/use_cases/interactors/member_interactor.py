from shared.auth.use_cases.interactors.auth_interactor import AuthInteractor, MemberSession
from spokes.team.member.adapter.inbound.api.v1.schema.member_schema import MemberProfile
from spokes.team.member.domain.entities.member_entity import MemberEntity


class MemberInteractor:
    """팀원 공간의 처리 순서: 내 정보, 비밀번호 설정."""

    def __init__(self):
        pass

    def profile(self, member: MemberSession) -> MemberProfile:
        return MemberProfile(
            name=member.name,
            team="관리자" if member.is_admin else member.team,
            role=member.role,
            is_admin=member.is_admin,
            password_set=member.password_set,
            can_enter_office=MemberEntity.can_enter_office(member.team, member.is_admin),
        )

    async def change_password(self, member: MemberSession, password: str, password_confirm: str) -> None:
        await AuthInteractor().set_password(member, password, password_confirm)
