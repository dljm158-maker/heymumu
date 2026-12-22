from pathlib import Path

import pandas as pd

from spokes.workspace.seoul.builder.allocation_builder import AllocationBuilder
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationRequest
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result import AllocationResult, DistrictAllocation
from spokes.workspace.seoul.adapter.outbound.repositories.cctv_repository import CctvModel
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.weight_request import WeightRequest, WeightResult
from spokes.workspace.seoul.use_cases.interactors.allocation_interactor import AllocationService
from spokes.workspace.seoul.strategy.integer_programming_strategy import IntegerProgrammingStrategy

MERGE_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "derived_data" / "_merge.csv"
OPTIMIZATION_STRATEGY = "정수계획법"

# 요청에 담겨 오는 비중 이름. WeightRequest 필드, 아래 프로퍼티, 화면이 보내는 키가 글자까지 같다.
WEIGHT_FIELDS = (
    "crime_count_weight",
    "crime_rate_weight",
    "arrest_count_weight",
    "cctv_count_weight",
    "population_weight",
)


# 지도 패널에서 전송한 '지표별 배분 비중' 요청을 받아 프로퍼티로 담는다.
# 요청마다 새로 만들어 쓰고, 값을 저장하지 않으며 배분 계산도 하지 않는다.
class SeoulService:

    def __init__(self):
        self._crime_count_weight: int = 0
        self._crime_rate_weight: int = 0
        self._arrest_count_weight: int = 0
        self._cctv_count_weight: int = 0
        self._population_weight: int = 0

    @property
    def crime_count_weight(self) -> int:
        return self._crime_count_weight

    @crime_count_weight.setter
    def crime_count_weight(self, crime_count_weight: int):
        self._crime_count_weight = crime_count_weight

    @property
    def crime_rate_weight(self) -> int:
        return self._crime_rate_weight

    @crime_rate_weight.setter
    def crime_rate_weight(self, crime_rate_weight: int):
        self._crime_rate_weight = crime_rate_weight

    @property
    def arrest_count_weight(self) -> int:
        return self._arrest_count_weight

    @arrest_count_weight.setter
    def arrest_count_weight(self, arrest_count_weight: int):
        self._arrest_count_weight = arrest_count_weight

    @property
    def cctv_count_weight(self) -> int:
        return self._cctv_count_weight

    @cctv_count_weight.setter
    def cctv_count_weight(self, cctv_count_weight: int):
        self._cctv_count_weight = cctv_count_weight

    @property
    def population_weight(self) -> int:
        return self._population_weight

    @population_weight.setter
    def population_weight(self, population_weight: int):
        self._population_weight = population_weight

    # 다섯 비중의 합계 (읽기 전용)
    @property
    def weight_total(self) -> int:
        return sum(getattr(self, field) for field in WEIGHT_FIELDS)

    def receive_weights(self, request: WeightRequest) -> WeightResult:
        """Copy each weight in the request into the matching property and return what was received."""
        for field in WEIGHT_FIELDS:
            setattr(self, field, getattr(request, field))
        if self.weight_total == 0:
            raise ValueError("비중을 하나 이상 0보다 크게 정해 주세요.")
        return WeightResult(
            **{field: getattr(self, field) for field in WEIGHT_FIELDS},
            weight_total=self.weight_total,
            message=f"비중을 받았습니다. 합계 {self.weight_total}%입니다. 배분 계산은 아직 하지 않았습니다.",
        )

    def allocate_for_arrest_rate(self, request: AllocationRequest) -> AllocationResult:
        """Allocate new CCTVs from the 09 settings form.

        정수계획법이면 전체 검거율이 가장 크게 오르는 구별 배분을 계산하고,
        다른 전략은 기존 AllocationService에 그대로 맡긴다. 잘못된 값이면 ValueError.
        """
        if request.strategy != OPTIMIZATION_STRATEGY:
            return AllocationService().allocate(request)

        # Builder로 조건을 묶으면서 ConstraintHandler 검사를 함께 한다.
        conditions = (
            AllocationBuilder()
            .set_year(request.target_year)
            .set_total_cctv(request.total_cctv)
            .set_minimum_per_district(request.minimum_per_district)
            .set_maximum_per_district(request.maximum_per_district)
            .set_strategy(request.strategy)
            .build()
        )
        target_year = int(conditions.target_year or 0)
        total_cctv = int(conditions.total_cctv or 0)
        minimum_per_district = int(conditions.minimum_per_district or 0)
        maximum_per_district = int(conditions.maximum_per_district or 0)

        counts = CctvModel().extract_district_counts()
        existing_cctv = dict(zip(counts["district"], counts["cctv_count"].astype(int)))
        unsolved_crimes = self._read_unsolved_crimes()
        new_cctv = IntegerProgrammingStrategy(unsolved_crimes).allocate(
            existing_cctv, total_cctv, minimum_per_district, maximum_per_district
        )

        districts = [
            DistrictAllocation(
                district=district,
                existing_cctv=existing,
                new_cctv=new_cctv[district],
                after_cctv=existing + new_cctv[district],
            )
            for district, existing in existing_cctv.items()
        ]
        return AllocationResult(
            target_year=target_year,
            strategy=OPTIMIZATION_STRATEGY,
            total_cctv=total_cctv,
            maximum_per_district=maximum_per_district,
            districts=districts,
            message=(
                f"{target_year}년 신규 CCTV {total_cctv:,}대를 전체 검거율이 가장 크게 오르도록 정수계획법으로 배분했습니다. "
                f"(가정: 신규 CCTV가 맡는 몫만큼 그 구의 미검거 범죄가 검거됩니다.)"
            ),
        )

    def _read_unsolved_crimes(self) -> dict[str, int]:
        """2021 crimes minus arrests per district. Districts with two police stations appear twice, so keep one row."""
        data = pd.read_csv(MERGE_PATH).drop_duplicates("구명")
        return {str(row["구명"]): int(row["범죄"]) - int(row["검거"]) for _, row in data.iterrows()}
