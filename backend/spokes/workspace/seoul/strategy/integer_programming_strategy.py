import heapq

from spokes.workspace.seoul.strategy.allocation_strategy import AllocationStrategy


# 정수계획법: 전체 검거율(= 전체 검거 ÷ 전체 범죄)을 가장 크게 만드는 구별 정수 배분을 찾는다.
#
# 가정 (SeoulService가 넘겨주는 값으로 계산):
#   구 i의 미검거 범죄(unsolved_i = 범죄 − 검거)를 그 구의 CCTV가 나눠 맡는다고 보고,
#   신규 x대가 맡는 몫 x / (기존_i + x) 만큼 추가 검거가 늘어난다고 본다.
#   추가 검거_i(x) = unsolved_i × x / (기존_i + x)
#   전체 범죄 수는 바뀌지 않으므로 '전체 검거율 최대화' = 'Σ 추가 검거_i(x_i) 최대화'.
# 제약: Σ x_i = 신규 설치 목표, 최소 ≤ x_i ≤ 최대, x_i는 정수.
#
# 한 대를 더 줄 때 늘어나는 추가 검거(한계 효과)는 대수가 늘수록 줄어든다(오목 함수).
# 이런 문제는 모든 구에 최소를 먼저 주고, 남은 대수를 한 대씩 '한계 효과가 가장 큰 구'에 주면
# 정수 최적해가 된다. 그래서 별도 라이브러리 없이 정확한 최적 배분을 구한다.
class IntegerProgrammingStrategy(AllocationStrategy):

    def __init__(self, unsolved_crimes: dict[str, int]):
        self._unsolved_crimes = unsolved_crimes

    def _marginal_gain(self, existing: int, unsolved: int, current: int) -> float:
        """Extra arrests from giving one more CCTV to a district that already has `current` new ones."""
        after = current + 1
        return unsolved * (after / (existing + after) - current / (existing + current))

    def allocate(
        self,
        existing_cctv: dict[str, int],
        total_cctv: int,
        minimum_per_district: int,
        maximum_per_district: int,
    ) -> dict[str, int]:
        district_count = len(existing_cctv)
        if minimum_per_district * district_count > total_cctv:
            raise ValueError(
                f"모든 구에 최소 {minimum_per_district}대씩 주려면 {minimum_per_district * district_count:,}대가 필요합니다. "
                f"신규 설치 목표를 늘리거나 최소를 낮춰 주세요."
            )
        if maximum_per_district * district_count < total_cctv:
            raise ValueError(
                f"모든 구에 최대 {maximum_per_district}대씩 줘도 {maximum_per_district * district_count:,}대입니다. "
                f"신규 설치 목표를 줄이거나 최대를 높여 주세요."
            )
        missing = [district for district in existing_cctv if district not in self._unsolved_crimes]
        if missing:
            raise ValueError(f"검거 자료가 없는 구가 있습니다: {', '.join(missing)}")

        allocation = {district: minimum_per_district for district in existing_cctv}
        # 한계 효과가 큰 순서로 꺼내기 위해 음수로 넣는다. 같으면 구 이름 순.
        heap = [
            (-self._marginal_gain(existing_cctv[district], self._unsolved_crimes[district], minimum_per_district), district)
            for district in existing_cctv
            if minimum_per_district < maximum_per_district
        ]
        heapq.heapify(heap)
        for _ in range(total_cctv - minimum_per_district * district_count):
            _, district = heapq.heappop(heap)
            allocation[district] += 1
            if allocation[district] < maximum_per_district:
                gain = self._marginal_gain(existing_cctv[district], self._unsolved_crimes[district], allocation[district])
                heapq.heappush(heap, (-gain, district))
        return allocation
