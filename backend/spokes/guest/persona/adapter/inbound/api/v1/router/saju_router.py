from fastapi import APIRouter, HTTPException

from adapter.inbound.api.v1.schema.saju_schema import SajuRequest, SajuResult
from use_cases.interactors.saju_interactor import DateOutOfRangeError, SajuService

router = APIRouter(prefix="/saju")


# 생년월일은 개인정보라 주소(서버 기록)에 남지 않도록 POST 본문으로 받는다.
@router.post("/pillars", response_model=SajuResult)
def get_pillars(request: SajuRequest) -> SajuResult:
    try:
        return SajuService().get_pillars(request.birth_date)
    except DateOutOfRangeError as error:
        raise HTTPException(status_code=422, detail="1970년부터 2026년 사이의 날짜만 볼 수 있습니다.") from error
