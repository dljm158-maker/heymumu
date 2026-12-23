from fastapi import APIRouter, Depends, HTTPException, Response

from shared.auth.adapter.inbound.api.v1.router.google_auth_router import require_member
from shared.auth.use_cases.interactors.auth_interactor import AuthAccessError, MemberSession
from spokes.team.member.adapter.inbound.api.v1.schema.office_room_schema import (
    OfficeRoomEnterRequest,
    OfficeRoomLeaveResult,
    OfficeRoomRefused,
    OfficeRoomResult,
)
from spokes.team.member.adapter.outbound.repositories.supabase_office_room_repository import SupabaseOfficeRoomRepository
from spokes.team.member.use_cases.interactors.office_room_interactor import OfficeRoomInteractor, OfficeRoomTakenError
from spokes.team.member.use_cases.ports.office_room_repository_port import OfficeRoomUnavailableError

# 사무실 룸 입장 상태 API. 관리자와 3팀만 쓴다. (비로그인 401, 다른 팀·비밀번호 설정 전·명단 밖 403)
router = APIRouter(prefix="/office-rooms")

ROOM_TAKEN = "다른 팀원이 먼저 들어갔어요. 다른 역할을 골라 주세요."
ROOM_UNAVAILABLE = "룸 상태를 확인하지 못했어요. 잠시 후 다시 시도해 주세요."


def _interactor() -> OfficeRoomInteractor:
    return OfficeRoomInteractor(SupabaseOfficeRoomRepository())


def _fail(error: AuthAccessError | OfficeRoomUnavailableError) -> HTTPException:
    status_code, message = (error.status_code, error.message) if isinstance(error, AuthAccessError) else (502, ROOM_UNAVAILABLE)
    return HTTPException(status_code=status_code, detail=message, headers={"Cache-Control": "no-store"})


# 화면이 주기적으로 부른다. 내 룸을 유지하는 신호와 전체 상태 확인을 한 번에 한다.
@router.post("/sync", response_model=OfficeRoomResult)
async def sync_office_rooms(member: MemberSession = Depends(require_member)):
    try:
        return {"rooms": await _interactor().sync(member)}
    except (AuthAccessError, OfficeRoomUnavailableError) as error:
        raise _fail(error) from error


# 룸에 들어가거나 역할을 바꾼다. 다른 사람이 있으면 409이고 원래 룸은 그대로다.
@router.post("/enter", response_model=OfficeRoomResult | OfficeRoomRefused, responses={409: {"model": OfficeRoomRefused}})
async def enter_office_room(
    payload: OfficeRoomEnterRequest, response: Response, member: MemberSession = Depends(require_member)
):
    try:
        return {"rooms": await _interactor().enter(member, payload.role_id)}
    except OfficeRoomTakenError:
        # 예외로 던지면 이번에 연장된 로그인 쿠키가 응답에서 빠지므로 상태 코드만 바꿔 돌려준다.
        response.status_code = 409
        return {"detail": ROOM_TAKEN}
    except (AuthAccessError, OfficeRoomUnavailableError) as error:
        raise _fail(error) from error


# 로그아웃할 때 룸을 바로 비운다.
@router.post("/leave", response_model=OfficeRoomLeaveResult)
async def leave_office_room(member: MemberSession = Depends(require_member)):
    try:
        await _interactor().leave(member)
    except (AuthAccessError, OfficeRoomUnavailableError) as error:
        raise _fail(error) from error
    return {"left": True}
