import logging
from datetime import date

import httpx

from shared.auth.adapter.outbound.repositories.auth_repository import RosterUnavailableError, supabase_rest_config
from shared.auth.adapter.outbound.supabase_client_adapter import SupabaseClientAdapter
from spokes.admin.game_report.use_cases.dtos.game_report_input_dto import GameReportInputDto
from spokes.admin.game_report.use_cases.dtos.game_report_output_dto import GameReportOutputDto
from spokes.admin.game_report.use_cases.ports.game_report_repository_port import (
    GameReportRepositoryPort,
    GameReportUnavailableError,
)

logger = logging.getLogger(__name__)

TABLE_PATH = "/rest/v1/game_reports"


class SupabaseGameReportRepository(GameReportRepositoryPort):
    """public.game_reports를 secret key로 쓴다. (docs/supabase-setup.sql)"""

    def __init__(self):
        pass

    async def list_all(self) -> list[GameReportOutputDto]:
        response = await self._request("GET", params={"select": "report_date,body", "order": "report_date.desc"})
        return [
            GameReportOutputDto(report_date=date.fromisoformat(row["report_date"]), body=str(row["body"]))
            for row in response.json()
        ]

    async def save(self, report: GameReportInputDto) -> None:
        await self._request(
            "POST",
            params={"on_conflict": "report_date"},
            json={"report_date": report.report_date.isoformat(), "body": report.body},
            prefer="resolution=merge-duplicates,return=minimal",
        )

    async def delete(self, report_date: date) -> bool:
        response = await self._request(
            "DELETE",
            params={"report_date": f"eq.{report_date.isoformat()}", "select": "report_date"},
            prefer="return=representation",
        )
        return len(response.json()) > 0

    async def _request(self, method: str, prefer: str | None = None, **options) -> httpx.Response:
        try:
            url, headers = supabase_rest_config()
            if prefer:
                headers["Prefer"] = prefer
            response = await SupabaseClientAdapter.client().request(method, f"{url}{TABLE_PATH}", headers=headers, **options)
        except (RosterUnavailableError, httpx.HTTPError) as error:
            raise GameReportUnavailableError("game report request failed") from error
        if not response.is_success:
            # 응답 본문에는 보고서 내용이 있을 수 있어 상태 코드만 남긴다.
            logger.warning("game report request failed (%s): HTTP %s", method, response.status_code)
            raise GameReportUnavailableError(f"HTTP {response.status_code}")
        return response
