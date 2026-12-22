from fastapi import APIRouter, HTTPException

from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationRequest
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result import AllocationResult
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.weight_request import WeightRequest, WeightResult
from spokes.workspace.seoul.use_cases.interactors.seoul_interactor import SeoulService

# 요청을 받아 서비스를 호출하고 응답을 돌려준다.
router = APIRouter()


# 지도 패널의 '전송' 버튼: 지표별 배분 비중 5개를 받아 SeoulService 프로퍼티에 담고 돌려준다.
# 범위(0~100) 밖이면 422, 합계가 0이면 400을 돌려준다.
@router.post("/seoul/weights")
def receive_weights(payload: WeightRequest) -> WeightResult:
    try:
        return SeoulService().receive_weights(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error


# 09 '시뮬레이션 설정'의 '전송' 버튼: 배분 조건을 받아 SeoulService가 구별 신규 대수를 계산한다.
# 정수계획법은 전체 검거율이 가장 크게 오르는 배분을 찾는다. 잘못된 값이면 400을 돌려준다.
@router.post("/seoul/allocation-optimization")
def optimize_allocation(payload: AllocationRequest) -> AllocationResult:
    try:
        return SeoulService().allocate_for_arrest_rate(payload)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
