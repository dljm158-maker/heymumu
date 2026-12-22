from typing import Self

from spokes.workspace.seoul.handler.constraint_handler import ConstraintHandler
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationRequest


# 배분 조건을 한 가지씩 정한 뒤 build()로 AllocationRequest 하나로 묶는다. (Builder 패턴)
# 예:
#     request = (
#         AllocationBuilder()
#         .set_year(2027)
#         .set_total_cctv(1000)
#         .set_minimum_per_district(10)
#         .set_maximum_per_district(150)
#         .set_strategy("균등 배분")
#         .build()
#     )
# 배분 계산은 하지 않는다. 조건을 묶고 올바른지 확인하는 데까지만 한다.
class AllocationBuilder:

    def __init__(self):
        self._target_year: float | None = None
        self._total_cctv: float | None = None
        self._minimum_per_district: float | None = None
        self._maximum_per_district: float | None = None
        self._strategy: str | None = None

    def set_year(self, target_year: float) -> Self:
        self._target_year = target_year
        return self

    def set_total_cctv(self, total_cctv: float) -> Self:
        self._total_cctv = total_cctv
        return self

    def set_minimum_per_district(self, minimum_per_district: float) -> Self:
        self._minimum_per_district = minimum_per_district
        return self

    def set_maximum_per_district(self, maximum_per_district: float) -> Self:
        self._maximum_per_district = maximum_per_district
        return self

    def set_strategy(self, strategy: str) -> Self:
        self._strategy = strategy
        return self

    def build(self) -> AllocationRequest:
        """Bundle the conditions into one request. Raise ValueError if any condition is wrong."""
        request = AllocationRequest(
            target_year=self._target_year,
            total_cctv=self._total_cctv,
            minimum_per_district=self._minimum_per_district,
            maximum_per_district=self._maximum_per_district,
            strategy=self._strategy,
        )
        errors = ConstraintHandler().find_errors(request)
        if errors:
            raise ValueError("\n".join(errors))
        return request
