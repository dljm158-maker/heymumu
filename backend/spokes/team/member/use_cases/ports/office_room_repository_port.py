from abc import ABC, abstractmethod

from spokes.team.member.use_cases.dtos.office_room_output_dto import OfficeRoomOutputDto


class OfficeRoomUnavailableError(Exception):
    """룸 상태 저장소를 쓸 수 없다. (설정 없음, 네트워크 오류 등)"""


class OfficeRoomRepositoryPort(ABC):
    """룸 입장 상태를 저장하는 곳. 룸 하나에 한 명, 한 사람에 룸 하나는 저장소(DB)가 보장한다."""

    def __init__(self):
        pass

    @abstractmethod
    async def enter(self, member_id: int, role_id: str) -> bool:
        """룸에 들어가거나 옮긴다. 다른 사람이 있으면 False이고 원래 룸은 그대로다."""

    @abstractmethod
    async def sync(self, member_id: int) -> list[OfficeRoomOutputDto]:
        """내 룸을 유지하는 신호를 남기고, 사람이 있는 룸을 모두 돌려준다."""

    @abstractmethod
    async def leave(self, member_id: int) -> None:
        """내 룸을 비운다. 룸이 없어도 오류가 아니다."""
