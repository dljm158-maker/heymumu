from pydantic import BaseModel


# 자치구 한 곳의 배분 결과
class DistrictAllocation(BaseModel):
    district: str  # 자치구 이름
    existing_cctv: int  # 2025년 설치 대수
    new_cctv: int  # 이번에 배분한 신규 대수
    after_cctv: int  # 배분 후 합계 (existing_cctv + new_cctv)


# POST /seoul/allocation 응답. 입력 오류는 HTTP 400으로 돌려주므로, 이 형식은 계산에 성공했을 때만 쓴다.
class AllocationResult(BaseModel):
    target_year: int
    strategy: str
    total_cctv: int
    maximum_per_district: int  # 화면에서 지도 색 기준(최대 대비 비율)으로 쓴다
    districts: list[DistrictAllocation]
    message: str
