from fastapi import APIRouter, HTTPException

from spokes.workspace.seoul.adapter.inbound.api.v1.schema.crime_analysis_result import CrimeAnalysisResult
from spokes.workspace.seoul.use_cases.interactors.crime_interactor import CrimeService

# 요청을 받아 서비스를 호출하고 응답을 돌려준다.
router = APIRouter()


# 09 지도 영역의 '범죄 상관관계', '유형별 히트맵' 탭 자료. 자료가 맞지 않으면 500을 돌려준다.
@router.get("/seoul/crime-analysis")
def get_crime_analysis() -> CrimeAnalysisResult:
    try:
        return CrimeService().analyze()
    except (ValueError, FileNotFoundError, KeyError) as error:
        raise HTTPException(status_code=500, detail="범죄 분석 자료를 만들지 못했습니다.") from error
