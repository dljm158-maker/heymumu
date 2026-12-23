from pydantic import BaseModel, ConfigDict, field_validator

from spokes.team.member.domain.constants.office_room_constant import OfficeRoomConstant


class OfficeRoomEnterRequest(BaseModel):
    """들어갈 역할만 받는다. 이름이나 메일을 함께 보내면 거절한다."""

    model_config = ConfigDict(extra="forbid")

    role_id: str

    @field_validator("role_id")
    @classmethod
    def known_role(cls, value: str) -> str:
        if value not in OfficeRoomConstant.ROLE_IDS:
            raise ValueError("unknown role_id")
        return value


class OfficeRoom(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    role_id: str
    name: str
    is_mine: bool


class OfficeRoomResult(BaseModel):
    """사람이 있는 룸만 들어 있다."""

    rooms: list[OfficeRoom]


class OfficeRoomRefused(BaseModel):
    detail: str


class OfficeRoomLeaveResult(BaseModel):
    left: bool
