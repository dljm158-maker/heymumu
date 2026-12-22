from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse

from shared.auth.adapter.inbound.api.v1.router.google_auth_router import require_member_setup
from shared.auth.adapter.outbound.auth_adapter import LoginError
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService
from shared.auth.use_cases.interactors.auth_interactor import MemberSession
from spokes.team.member.adapter.inbound.api.v1.schema.member_schema import (
    MemberProfile,
    PasswordChangeRequest,
    PasswordChangeResult,
)
from spokes.team.member.use_cases.interactors.member_interactor import MemberInteractor

# 팀원(명단 회원)과 관리자가 쓰는 API. 요청을 받아 검사·유스케이스 호출 후 응답을 돌려준다.
router = APIRouter()


# My Page의 내 정보. 비밀번호 설정 전인 회원도 볼 수 있다.
@router.get("/members/me", response_model=MemberProfile)
def get_my_profile(member: MemberSession = Depends(require_member_setup)) -> MemberProfile:
    return MemberInteractor().profile(member)


# 새 비밀번호 설정. 성공하면 모든 기기에서 로그아웃되고 로그인 쿠키도 지운다.
@router.post("/members/me/password", response_model=PasswordChangeResult)
async def change_my_password(payload: PasswordChangeRequest, member: MemberSession = Depends(require_member_setup)):
    try:
        await MemberInteractor().change_password(member, payload.password, payload.password_confirm)
    except LoginError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message, headers={"Cache-Control": "no-store"}) from error
    response = JSONResponse({"logged_out": True}, headers={"Cache-Control": "no-store"})
    GoogleAuthService().clear_session_cookies(response)
    return response
