from spokes.workspace.seoul.handler.constraint_handler import ConstraintHandler
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_request import AllocationCheckResult, AllocationRequest
from spokes.workspace.seoul.adapter.inbound.api.v1.schema.allocation_result import AllocationResult, DistrictAllocation
from spokes.workspace.seoul.adapter.outbound.repositories.cctv_repository import CctvModel
from spokes.workspace.seoul.strategy.allocation_strategy import AllocationStrategy
from spokes.workspace.seoul.strategy.equal_strategy import EqualStrategy

# 계산할 수 있는 전략. 나머지 전략은 만들면 여기에 추가한다.
STRATEGIES: dict[str, type[AllocationStrategy]] = {
    "균등 배분": EqualStrategy,
}


# 배분 조건을 검사하고, 고른 전략으로 25개 구에 신규 CCTV를 배분한다.
class AllocationService:

    def __init__(self):
        pass

    def check_conditions(self, request: AllocationRequest) -> AllocationCheckResult:
        """Validate the request. Raise ValueError with Korean messages when an input is wrong."""
        errors = ConstraintHandler().find_errors(request)
        if errors:
            raise ValueError("\n".join(errors))
        return AllocationCheckResult(
            is_valid=True,
            message="입력값이 올바릅니다. 배분 계산은 아직 하지 않았습니다.",
        )

    def allocate(self, request: AllocationRequest) -> AllocationResult:
        """Validate the request and allocate new CCTVs. Raise ValueError with Korean messages when it cannot."""
        self.check_conditions(request)
        strategy_class = STRATEGIES.get(request.strategy or "")
        if strategy_class is None:
            raise ValueError(f"{request.strategy}은 아직 준비 중입니다. 지금은 균등 배분과 정수계획법만 계산할 수 있습니다.")

        # check_conditions를 통과했으므로 숫자 값은 모두 있고 정수다.
        target_year = int(request.target_year or 0)
        total_cctv = int(request.total_cctv or 0)
        minimum_per_district = int(request.minimum_per_district or 0)
        maximum_per_district = int(request.maximum_per_district or 0)

        counts = CctvModel().extract_district_counts()
        existing_cctv = dict(zip(counts["district"], counts["cctv_count"].astype(int)))
        new_cctv = strategy_class().allocate(existing_cctv, total_cctv, minimum_per_district, maximum_per_district)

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
            strategy=request.strategy or "",
            total_cctv=total_cctv,
            maximum_per_district=maximum_per_district,
            districts=districts,
            message=f"{target_year}년 신규 CCTV {total_cctv:,}대를 {len(districts)}개 구에 {request.strategy}했습니다.",
        )
