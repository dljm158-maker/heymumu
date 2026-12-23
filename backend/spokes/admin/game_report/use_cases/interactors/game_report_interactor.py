import hmac
from datetime import date

from spokes.admin.game_report.domain.constants.game_report_constant import GameReportConstant
from spokes.admin.game_report.use_cases.dtos.game_report_input_dto import GameReportInputDto
from spokes.admin.game_report.use_cases.dtos.game_report_output_dto import GameReportOutputDto
from spokes.admin.game_report.use_cases.ports.game_report_repository_port import GameReportRepositoryPort


class GameReportError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class GameReportInteractor:
    """개발 보고서 보기·삭제(관리자)와 저장(보고 루틴). 관리자 확인은 라우터의 require_admin이 한다."""

    def __init__(self, repository: GameReportRepositoryPort):
        self._repository = repository

    async def list_all(self) -> list[GameReportOutputDto]:
        return await self._repository.list_all()

    async def delete(self, report_date: date) -> None:
        if not await self._repository.delete(report_date):
            raise GameReportError(404, "이미 삭제됐거나 없는 보고서입니다.")

    async def save(self, report: GameReportInputDto) -> None:
        await self._repository.save(report)

    @staticmethod
    def check_token(expected: str, received: str) -> None:
        """보고 루틴이 보낸 토큰이 맞는지 확인한다. 토큰을 정하지 않았으면 아무도 저장할 수 없다."""
        if len(expected) < GameReportConstant.TOKEN_MIN_LENGTH:
            raise GameReportError(503, "보고서 저장 설정이 없습니다.")
        if not hmac.compare_digest(expected.encode(), received.encode()):
            raise GameReportError(401, "보고서를 저장할 권한이 없습니다.")
