from abc import ABC, abstractmethod


# 배분 전략의 공통 모양 (Strategy 패턴). 전략마다 allocate만 다르게 구현한다.
class AllocationStrategy(ABC):

    @abstractmethod
    def allocate(
        self,
        existing_cctv: dict[str, int],
        total_cctv: int,
        minimum_per_district: int,
        maximum_per_district: int,
    ) -> dict[str, int]:
        """Return the new CCTV count of each district. Raise ValueError with a Korean message if it cannot."""
