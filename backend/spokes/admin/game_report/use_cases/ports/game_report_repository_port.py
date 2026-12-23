from abc import ABC, abstractmethod
from datetime import date

from spokes.admin.game_report.use_cases.dtos.game_report_input_dto import GameReportInputDto
from spokes.admin.game_report.use_cases.dtos.game_report_output_dto import GameReportOutputDto


class GameReportUnavailableError(Exception):
    """보고서 저장소를 쓸 수 없다. (설정 없음, 표 없음, 네트워크 오류 등)"""


class GameReportRepositoryPort(ABC):
    """날짜마다 하나씩 보고서를 저장하는 곳."""

    def __init__(self):
        pass

    @abstractmethod
    async def list_all(self) -> list[GameReportOutputDto]:
        """최근 날짜부터 모두 돌려준다."""

    @abstractmethod
    async def save(self, report: GameReportInputDto) -> None:
        """그 날짜의 보고서를 저장한다. 이미 있으면 새 내용으로 바꾼다."""

    @abstractmethod
    async def delete(self, report_date: date) -> bool:
        """그 날짜의 보고서를 지운다. 없었으면 False."""
