import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone

import httpx

from shared.auth.adapter.outbound.supabase_client_adapter import SupabaseClientAdapter
from shared.auth.domain.entities.auth_entity import AuthEntity

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT = 10.0


class RosterUnavailableError(Exception):
    """명단(public.users)을 읽을 수 없다. (설정 없음, 네트워크 오류 등)"""


@dataclass
class RosterMember:
    id: int
    name: str
    email: str
    team: str
    role: str


def supabase_rest_config() -> tuple[str, dict[str, str]]:
    """public 스키마 REST 주소와 secret key 헤더. secret key는 백엔드에서만 쓴다. RLS를 우회하므로 꼭 필요한 열만 읽는다."""
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    secret_key = os.getenv("SUPABASE_SECRET_KEY", "").strip()
    if not url or not secret_key:
        raise RosterUnavailableError("SUPABASE_URL or SUPABASE_SECRET_KEY is missing")
    headers = {"apikey": secret_key}
    # 예전 service_role 키(JWT, "eyJ"로 시작)는 Authorization에도 넣는다. 새 secret 키(sb_secret_...)는 apikey만 쓴다.
    if secret_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {secret_key}"
    return url, headers


class AuthRepository:
    """팀 명단(public.users)에서 로그인할 수 있는 사람을 찾는다. 이름·메일은 로그에 남기지 않는다."""

    def __init__(self):
        pass

    async def find_member(self, email: str) -> RosterMember | None:
        wanted = AuthEntity.normalize_email(email)
        if not wanted:
            return None
        # 명단이 작아서(수십 명) 전부 읽어 파이썬에서 정규화해 비교한다. (표의 대소문자·빈칸 차이에 흔들리지 않게)
        for row in await self._select("id,name,email,team,role"):
            if AuthEntity.normalize_email(str(row.get("email") or "")) == wanted:
                return RosterMember(
                    id=int(row["id"]),
                    name=str(row.get("name") or ""),
                    email=wanted,
                    team=str(row.get("team") or "").strip(),
                    role=str(row.get("role") or "").strip(),
                )
        return None

    async def touch_last_login(self, member_id: int) -> None:
        """팀원이 로그인한 시각을 남긴다. 실패해도 로그인은 막지 않는다."""
        try:
            url, headers = supabase_rest_config()
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT) as client:
                response = await client.patch(
                    f"{url}/rest/v1/users",
                    params={"id": f"eq.{member_id}"},
                    headers={**headers, "Prefer": "return=minimal"},
                    json={"last_login_at": datetime.now(timezone.utc).isoformat()},
                )
            if not response.is_success:
                logger.warning("last_login_at update failed: HTTP %s", response.status_code)
        except (RosterUnavailableError, httpx.HTTPError):
            logger.warning("last_login_at update failed")

    async def _select(self, columns: str) -> list[dict]:
        url, headers = supabase_rest_config()
        try:
            response = await SupabaseClientAdapter.get(f"{url}/rest/v1/users", headers, {"select": columns})
        except httpx.HTTPError as error:
            raise RosterUnavailableError("roster request failed") from error
        if not response.is_success:
            logger.warning("roster request failed: HTTP %s", response.status_code)
            raise RosterUnavailableError(f"HTTP {response.status_code}")
        body = response.json()
        return body if isinstance(body, list) else []
