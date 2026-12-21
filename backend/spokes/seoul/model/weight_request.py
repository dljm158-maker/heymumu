from pydantic import BaseModel, Field


# 지도 패널의 '지표별 배분 비중' 막대 5개. 전송 버튼을 누르면 이 모양으로 들어온다.
# 이름은 지표 키(crime_count 등) 뒤에 _weight를 붙인다. 값은 0~100(%)의 정수.
class WeightRequest(BaseModel):
    crime_count_weight: int = Field(ge=0, le=100)  # 범죄 건수
    crime_rate_weight: int = Field(ge=0, le=100)  # 인구 1만 명당 범죄
    arrest_count_weight: int = Field(ge=0, le=100)  # 검거 건수
    cctv_count_weight: int = Field(ge=0, le=100)  # CCTV 수
    population_weight: int = Field(ge=0, le=100)  # 인구


# 서버가 받은 비중과 합계를 그대로 돌려준다. 배분 계산 결과가 아니다.
class WeightResult(BaseModel):
    crime_count_weight: int
    crime_rate_weight: int
    arrest_count_weight: int
    cctv_count_weight: int
    population_weight: int
    weight_total: int
    message: str
