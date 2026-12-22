from fastapi import APIRouter, HTTPException

from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationCheckResult, AllocationRequest
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result import AllocationResult
from spokes.workspace.seoul.use_cases.interactors.allocation_interactor import AllocationService

# 요청을 받아 서비스를 호출하고 응답을 돌려준다.
router = APIRouter()


# /cctv 09번 '조건 확인' 버튼: 입력값만 검사한다. 잘못된 값이면 400과 오류 문구를 돌려준다.
@router.post("/seoul/allocation-check")
def check_allocation_conditions(payload: AllocationRequest) -> AllocationCheckResult:
    try:
        return AllocationService().check_conditions(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


# /cctv 09번 '전송' 버튼: 입력값을 검사한 뒤 고른 전략으로 25개 구에 배분한다.
# 잘못된 값, 조건을 지킬 수 없는 값, 아직 준비 중인 전략이면 400과 오류 문구를 돌려준다.
@router.post("/seoul/allocation")
def allocate_cctv(payload: AllocationRequest) -> AllocationResult:
    try:
        return AllocationService().allocate(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
