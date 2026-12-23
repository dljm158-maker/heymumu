from dataclasses import dataclass
from datetime import date


@dataclass
class GameReportOutputDto:
    """하루치 개발 보고서."""

    report_date: date
    body: str
