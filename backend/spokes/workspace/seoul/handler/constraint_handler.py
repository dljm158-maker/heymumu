from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationRequest

# 화면(folium-section.tsx)의 배분 전략 선택지와 글자까지 같아야 한다.
STRATEGY_OPTIONS = ["균등 배분", "비례 배분", "가중치 배분", "탐욕 알고리즘", "정수계획법", "유전 알고리즘"]

# 이름이 모두 모음으로 끝나므로 오류 문구에 "를"/"는"을 붙인다.
NUMBER_FIELDS = {
    "target_year": "배분 연도",
    "total_cctv": "신규 설치 목표",
    "minimum_per_district": "자치구별 최소",
    "maximum_per_district": "자치구별 최대",
}

# 허용 범위(연도 범위, 설치 목표 상한, 25개 구 합계 검사)는 아직 정하지 않았다.
# 사용자가 기준을 정하면 여기에 추가한다.


# 배분 조건의 빈 값, 음수, 정수 여부, 선택값을 검사한다. 배분 계산은 하지 않는다.
class ConstraintHandler:

    def __init__(self):
        pass

    def find_errors(self, request: AllocationRequest) -> list[str]:
        """Return a Korean message for each problem in the request. An empty list means it passed."""
        errors: list[str] = []
        for field, label in NUMBER_FIELDS.items():
            value = getattr(request, field)
            if value is None:
                errors.append(f"{label}를 입력해 주세요.")
            elif value < 0:
                errors.append(f"{label}는 음수일 수 없습니다.")
            elif not float(value).is_integer():
                errors.append(f"{label}는 소수가 아닌 정수로 입력해 주세요.")

        if request.total_cctv is not None and 0 <= request.total_cctv < 1:
            errors.append("신규 설치 목표는 1대 이상이어야 합니다.")

        minimum, maximum = request.minimum_per_district, request.maximum_per_district
        if minimum is not None and maximum is not None and minimum >= 0 and maximum >= 0 and maximum < minimum:
            errors.append("자치구별 최대는 자치구별 최소보다 작을 수 없습니다.")

        if not request.strategy:
            errors.append("배분 전략을 선택해 주세요.")
        elif request.strategy not in STRATEGY_OPTIONS:
            errors.append("배분 전략은 화면에 있는 6가지 중에서 골라 주세요.")
        return errors
