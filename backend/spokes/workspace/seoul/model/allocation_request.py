from pydantic import BaseModel


# /cctv 09번 '시뮬레이션 설정' 화면의 입력칸과 같은 항목.
# 빈 칸은 None으로 받고, 값이 올바른지는 ConstraintHandler가 검사한다.
class AllocationRequest(BaseModel):
    target_year: float | None = None  # 배분 연도
    total_cctv: float | None = None  # 신규 설치 목표(대)
    minimum_per_district: float | None = None  # 자치구별 최소(대)
    maximum_per_district: float | None = None  # 자치구별 최대(대)
    strategy: str | None = None  # 배분 전략


# 조건 확인 결과. 입력 오류는 HTTP 400으로 돌려주므로, 이 형식은 통과했을 때만 쓴다.
class AllocationCheckResult(BaseModel):
    is_valid: bool
    message: str
