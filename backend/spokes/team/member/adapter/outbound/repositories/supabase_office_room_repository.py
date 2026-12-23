import logging

import httpx

from shared.auth.adapter.outbound.repositories.auth_repository import RosterUnavailableError, supabase_rest_config
from shared.auth.adapter.outbound.supabase_client_adapter import SupabaseClientAdapter
from spokes.team.member.use_cases.dtos.office_room_output_dto import OfficeRoomOutputDto
from spokes.team.member.use_cases.ports.office_room_repository_port import (
    OfficeRoomRepositoryPort,
    OfficeRoomUnavailableError,
)

logger = logging.getLogger(__name__)


class SupabaseOfficeRoomRepository(OfficeRoomRepositoryPort):
    """public.office_room_entries를 secret key로 쓴다. 입장과 3분 규칙은 DB 함수가 한 번에 처리한다. (docs/supabase-setup.sql)"""

    def __init__(self):
        pass

    async def enter(self, member_id: int, role_id: str) -> bool:
        response = await self._request(
            "POST", "/rest/v1/rpc/enter_office_room", json={"p_member_id": member_id, "p_role_id": role_id}
        )
        return response.json() is True

    async def sync(self, member_id: int) -> list[OfficeRoomOutputDto]:
        response = await self._request("POST", "/rest/v1/rpc/sync_office_rooms", json={"p_member_id": member_id})
        return [
            OfficeRoomOutputDto(role_id=str(row["role_id"]), name=str(row["name"]).strip(), is_mine=row["is_mine"] is True)
            for row in response.json()
        ]

    async def leave(self, member_id: int) -> None:
        await self._request("DELETE", "/rest/v1/office_room_entries", params={"member_id": f"eq.{member_id}"})

    async def _request(self, method: str, path: str, **options) -> httpx.Response:
        try:
            url, headers = supabase_rest_config()
            response = await SupabaseClientAdapter.client().request(method, f"{url}{path}", headers=headers, **options)
        except (RosterUnavailableError, httpx.HTTPError) as error:
            raise OfficeRoomUnavailableError("office room request failed") from error
        if not response.is_success:
            # 응답 본문에는 회원 정보가 있을 수 있어 상태 코드만 남긴다.
            logger.warning("office room request failed (%s): HTTP %s", method, response.status_code)
            raise OfficeRoomUnavailableError(f"HTTP {response.status_code}")
        return response
