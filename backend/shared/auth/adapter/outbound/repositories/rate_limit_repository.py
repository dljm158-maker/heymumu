import hashlib
import hmac
import logging
import os
from dataclasses import dataclass

import httpx

from shared.auth.adapter.outbound.repositories.auth_repository import RosterUnavailableError, supabase_rest_config
from shared.auth.adapter.outbound.supabase_client_adapter import SupabaseClientAdapter

logger = logging.getLogger(__name__)


class RateLimitUnavailableError(Exception):
    """횟수를 셀 수 없다. (설정 없음, 네트워크 오류 등) 세지 못하면 통과시키지 않는다."""


@dataclass
class RateLimitRule:
    key: str
    limit: int
    window_seconds: int


class RateLimitRepository:
    """횟수 제한을 public.rate_limit_hits에 센다. 서버가 새로 켜지거나 여러 대여도 같은 횟수를 본다. (docs/supabase-setup.sql)"""

    def __init__(self):
        pass

    @staticmethod
    def private_key(action: str, email: str) -> str:
        """메일 대신 저장할 값. 서버 비밀값으로 바꿔 두므로 표를 봐도 누구의 메일인지 알 수 없다."""
        secret = os.getenv("SUPABASE_SECRET_KEY", "").strip()
        return f"{action}:{hmac.new(secret.encode(), email.encode(), hashlib.sha256).hexdigest()}"

    async def take(self, rules: list[RateLimitRule]) -> int:
        """모든 제한 안이면 한 번씩 세고 0. 하나라도 넘었으면 세지 않고 기다릴 초를 돌려준다. 확인과 기록은 DB 함수가 한 번에 한다."""
        body = [{"key": rule.key, "limit": rule.limit, "window_seconds": rule.window_seconds} for rule in rules]
        response = await self._request("POST", "/rest/v1/rpc/take_rate_limit", json={"p_rules": body})
        try:
            wait = response.json()
        except ValueError:
            wait = None
        if type(wait) is not int:
            raise RateLimitUnavailableError("unexpected rate limit response")
        return wait

    async def clear(self, key: str) -> None:
        await self._request("DELETE", "/rest/v1/rate_limit_hits", params={"key": f"eq.{key}"})

    async def _request(self, method: str, path: str, **options) -> httpx.Response:
        try:
            url, headers = supabase_rest_config()
            response = await SupabaseClientAdapter.client().request(method, f"{url}{path}", headers=headers, **options)
        except (RosterUnavailableError, httpx.HTTPError) as error:
            logger.warning("rate limit request failed (%s)", method)
            raise RateLimitUnavailableError("rate limit request failed") from error
        if not response.is_success:
            logger.warning("rate limit request failed (%s): HTTP %s", method, response.status_code)
            raise RateLimitUnavailableError(f"HTTP {response.status_code}")
        return response
