from spokes.workspace.seoul.strategy.allocation_strategy import AllocationStrategy


# 균등 배분: 모든 구에 같은 대수를 주고, 나누어떨어지지 않고 남은 대수는
# 기존 CCTV가 적은 구부터 1대씩 더 준다. (기존 대수가 같으면 구 이름 순)
class EqualStrategy(AllocationStrategy):

    def allocate(
        self,
        existing_cctv: dict[str, int],
        total_cctv: int,
        minimum_per_district: int,
        maximum_per_district: int,
    ) -> dict[str, int]:
        district_count = len(existing_cctv)
        base, remainder = divmod(total_cctv, district_count)
        largest = base + 1 if remainder else base

        if base < minimum_per_district:
            raise ValueError(
                f"균등 배분하면 구마다 {base}대인데 자치구별 최소 {minimum_per_district}대보다 적습니다. "
                f"신규 설치 목표를 {minimum_per_district * district_count:,}대 이상으로 늘리거나 최소를 낮춰 주세요."
            )
        if largest > maximum_per_district:
            raise ValueError(
                f"균등 배분하면 구마다 최대 {largest}대인데 자치구별 최대 {maximum_per_district}대보다 많습니다. "
                f"신규 설치 목표를 {maximum_per_district * district_count:,}대 이하로 줄이거나 최대를 높여 주세요."
            )

        fewest_first = sorted(existing_cctv, key=lambda district: (existing_cctv[district], district))
        extra = set(fewest_first[:remainder])
        return {district: base + (1 if district in extra else 0) for district in existing_cctv}
