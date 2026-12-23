from dataclasses import dataclass


@dataclass
class OfficeRoomOutputDto:
    """사람이 있는 룸 하나. 메일과 회원 번호는 담지 않는다."""

    role_id: str
    name: str
    is_mine: bool
