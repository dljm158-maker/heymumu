import os
from datetime import date

from fastapi import APIRouter, Depends, Header, HTTPException, Response

from shared.auth.adapter.inbound.api.v1.router.google_auth_router import require_admin
from spokes.admin.game_report.adapter.inbound.api.v1.schema.game_report_schema import (
    GameReportDeleteResult,
    GameReportFailure,
    GameReportListResult,
    GameReportSaveRequest,
    GameReportSaveResult,
)
from spokes.admin.game_report.adapter.outbound.repositories.supabase_game_report_repository import SupabaseGameReportRepository
from spokes.admin.game_report.use_cases.dtos.game_report_input_dto import GameReportInputDto
from spokes.admin.game_report.use_cases.interactors.game_report_interactor import GameReportError, GameReportInteractor
from spokes.admin.game_report.use_cases.ports.game_report_repository_port import GameReportUnavailableError

# 게임 개발실(/admin/gamer)의 보고서 보기와 삭제. 라우터 전체가 관리자 전용이다.
router = APIRouter(prefix="/game-reports", dependencies=[Depends(require_admin)])
# 보고 루틴이 보고서를 저장하는 주소. 로그인 대신 저장만 할 수 있는 토큰(GAME_REPORT_TOKEN)을 확인한다.
save_router = APIRouter(prefix="/game-reports")

REPORT_UNAVAILABLE = "보고서 저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요."


def _interactor() -> GameReportInteractor:
    return GameReportInteractor(SupabaseGameReportRepository())


# 예외로 던지면 이번에 연장된 로그인 쿠키가 응답에서 빠지므로 상태 코드만 바꿔 돌려준다.
def _fail(response: Response, status_code: int, message: str) -> dict[str, str]:
    response.status_code = status_code
    return {"detail": message}


def require_report_token(authorization: str = Header(default="")) -> None:
    try:
        GameReportInteractor.check_token(os.getenv("GAME_REPORT_TOKEN", "").strip(), authorization.removeprefix("Bearer "))
    except GameReportError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error


@router.get("", response_model=GameReportListResult | GameReportFailure)
async def list_game_reports(response: Response):
    try:
        return {"reports": await _interactor().list_all()}
    except GameReportUnavailableError:
        return _fail(response, 502, REPORT_UNAVAILABLE)


@router.delete("/{report_date}", response_model=GameReportDeleteResult | GameReportFailure)
async def delete_game_report(report_date: date, response: Response):
    try:
        await _interactor().delete(report_date)
    except GameReportError as error:
        return _fail(response, error.status_code, error.message)
    except GameReportUnavailableError:
        return _fail(response, 502, REPORT_UNAVAILABLE)
    return {"deleted": True}


# 같은 날짜로 다시 보내면 새 내용으로 바꾼다.
@save_router.post("", response_model=GameReportSaveResult, dependencies=[Depends(require_report_token)])
async def save_game_report(payload: GameReportSaveRequest):
    try:
        await _interactor().save(GameReportInputDto(report_date=payload.report_date, body=payload.body))
    except GameReportUnavailableError as error:
        raise HTTPException(status_code=502, detail=REPORT_UNAVAILABLE) from error
    return {"saved": True}
