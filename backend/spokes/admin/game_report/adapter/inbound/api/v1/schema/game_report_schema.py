from datetime import date
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

from spokes.admin.game_report.domain.constants.game_report_constant import GameReportConstant


class GameReport(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    report_date: date
    body: str


class GameReportListResult(BaseModel):
    """최근 날짜부터 들어 있다."""

    reports: list[GameReport]


class GameReportSaveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    report_date: date
    body: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=GameReportConstant.BODY_MAX_LENGTH)
    ]


class GameReportSaveResult(BaseModel):
    saved: bool


class GameReportDeleteResult(BaseModel):
    deleted: bool


class GameReportFailure(BaseModel):
    detail: str
