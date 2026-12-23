from shared.auth.use_cases.interactors.auth_interactor import AuthAccessError, MemberSession
from spokes.team.member.domain.entities.member_entity import MemberEntity
from spokes.team.member.use_cases.dtos.office_room_output_dto import OfficeRoomOutputDto
from spokes.team.member.use_cases.ports.office_room_repository_port import OfficeRoomRepositoryPort


class OfficeRoomTakenError(Exception):
    """고른 룸에 다른 사람이 있다."""


class OfficeRoomInteractor:
    """사무실 룸 입장, 상태 확인, 나가기. 누구인지는 로그인 정보로만 정하고 화면이 보낸 이름이나 메일은 받지 않는다."""

    def __init__(self, repository: OfficeRoomRepositoryPort):
        self._repository = repository

    async def enter(self, member: MemberSession, role_id: str) -> list[OfficeRoomOutputDto]:
        """들어간 뒤의 룸 상태를 돌려준다. 다른 사람이 있으면 OfficeRoomTakenError."""
        member_id = self._office_member_id(member)
        if not await self._repository.enter(member_id, role_id):
            raise OfficeRoomTakenError()
        return await self._repository.sync(member_id)

    async def sync(self, member: MemberSession) -> list[OfficeRoomOutputDto]:
        return await self._repository.sync(self._office_member_id(member))

    async def leave(self, member: MemberSession) -> None:
        await self._repository.leave(self._office_member_id(member))

    # --- 내부 ---
    def _office_member_id(self, member: MemberSession) -> int:
        """사무실에 들어갈 수 있는 사람의 명단 번호. 관리자 계정과 명단 계정은 번호가 같아서 룸을 하나만 쓴다."""
        if not MemberEntity.can_enter_office(member.team, member.is_admin, member.password_set):
            raise AuthAccessError(403, "사무실에 들어갈 수 있는 권한이 없습니다.")
        if member.member_id is None:
            raise AuthAccessError(503, "명단에서 내 이름을 찾지 못했어요. 잠시 후 다시 시도해 주세요.")
        return member.member_id
