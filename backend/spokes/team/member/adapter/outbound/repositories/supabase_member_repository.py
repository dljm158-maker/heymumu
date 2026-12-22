import logging
import os

import httpx

from shared.auth.adapter.outbound.repositories.auth_repository import RosterUnavailableError, supabase_rest_config
from shared.auth.domain.entities.auth_entity import AuthEntity
from spokes.team.member.use_cases.ports.member_repository_port import MemberRepositoryPort

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT = 10.0
COLUMNS = "id,name,email,team,role"  # last_login_at 등 다른 열은 읽지 않는다


class MemberRepositoryError(Exception):
    """주소록 저장소 오류. status_code 409는 같은 이메일이 이미 있을 때."""

    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def address_book_excluded_emails() -> set[str]:
    """주소록에서 뺄 메일(쉼표로 구분). 백엔드 설정값 ADDRESS_BOOK_EXCLUDED_EMAILS로만 관리한다."""
    raw = os.getenv("ADDRESS_BOOK_EXCLUDED_EMAILS", "")
    return {AuthEntity.normalize_email(email) for email in raw.split(",") if email.strip()}


class SupabaseMemberRepository(MemberRepositoryPort):
    """public.users를 secret key로 읽고 쓴다. (RLS는 켜 둔 채 백엔드만 접근)"""

    def __init__(self):
        pass

    async def list_entries(self) -> list[dict]:
        body = await self._request("GET", {"select": COLUMNS, "order": "team.asc,name.asc"}, None)
        return body if isinstance(body, list) else []

    async def add_entry(self, entry: dict) -> dict:
        body = await self._request("POST", {"select": COLUMNS}, entry, prefer="return=representation")
        return body[0] if isinstance(body, list) and body else {}

    async def update_entry(self, entry_id: int, entry: dict) -> dict | None:
        body = await self._request("PATCH", {"id": f"eq.{entry_id}", "select": COLUMNS}, entry, prefer="return=representation")
        return body[0] if isinstance(body, list) and body else None

    async def delete_entry(self, entry_id: int) -> bool:
        body = await self._request("DELETE", {"id": f"eq.{entry_id}", "select": "id"}, None, prefer="return=representation")
        return isinstance(body, list) and len(body) > 0

    async def _request(self, method: str, params: dict[str, str], payload: dict | None, prefer: str | None = None):
        try:
            url, headers = supabase_rest_config()
        except RosterUnavailableError as error:
            raise MemberRepositoryError(503, "서버에 Supabase 설정이 없습니다.") from error
        if prefer:
            headers = {**headers, "Prefer": prefer}
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                response = await client.request(method, f"{url}/rest/v1/users", params=params, headers=headers, json=payload)
        except httpx.HTTPError as error:
            raise MemberRepositoryError(502, "주소록 저장소에 연결하지 못했습니다.") from error
        if response.status_code == 409:
            raise MemberRepositoryError(409, "같은 이메일이 이미 주소록에 있습니다.")
        if not response.is_success:
            # 응답 본문에는 회원 정보가 있을 수 있어 상태 코드만 남긴다.
            logger.warning("address book request failed (%s): HTTP %s", method, response.status_code)
            raise MemberRepositoryError(502, "주소록을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.")
        if not response.content:
            return None
        return response.json()
