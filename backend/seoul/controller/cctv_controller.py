from fastapi import APIRouter, HTTPException

from seoul.model.allocation_request import AllocationCheckResult, AllocationRequest
from seoul.service.allocation_service import AllocationService

# 요청을 받아 서비스를 호출하고 응답을 돌려준다.
router = APIRouter()


# /cctv 09번 '조건 확인' 버튼: 입력값만 검사한다. 잘못된 값이면 400과 오류 문구를 돌려준다.
@router.post("/seoul/allocation-check")
def check_allocation_conditions(payload: AllocationRequest) -> AllocationCheckResult:
    try:
        return AllocationService().check_conditions(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
