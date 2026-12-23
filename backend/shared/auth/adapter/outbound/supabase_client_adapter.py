import asyncio

import httpx

REQUEST_TIMEOUT = 10.0
# 연결을 다시 쓰는 시간. 룸 상태 확인 주기(15초)보다 길어야 요청마다 새로 연결하지 않는다.
KEEPALIVE_SECONDS = 60.0


class SupabaseClientAdapter:
    """Supabase로 보내는 요청이 연결 하나를 함께 쓰게 한다. 요청마다 새로 연결하면 서버 계산 시간이 크게 늘어난다.
    키와 토큰은 여기에 담지 않고 요청할 때마다 헤더로 넘긴다."""

    _client: httpx.AsyncClient | None = None
    _loop: asyncio.AbstractEventLoop | None = None

    def __init__(self):
        pass

    @classmethod
    def client(cls) -> httpx.AsyncClient:
        loop = asyncio.get_running_loop()
        # 연결은 만들어진 이벤트 루프에서만 쓸 수 있다. (서버가 다시 시작됐거나 테스트가 새 루프를 만든 경우)
        if cls._client is None or cls._client.is_closed or cls._loop is not loop:
            limits = httpx.Limits(max_connections=20, max_keepalive_connections=5, keepalive_expiry=KEEPALIVE_SECONDS)
            cls._client = httpx.AsyncClient(timeout=REQUEST_TIMEOUT, limits=limits)
            cls._loop = loop
        return cls._client

    @classmethod
    async def get(cls, url: str, headers: dict[str, str], params: dict[str, str] | None = None) -> httpx.Response:
        """읽기 요청. 쉬는 동안 끊긴 연결을 다시 쓰다 실패하면 새 연결로 한 번만 더 보낸다."""
        try:
            return await cls.client().get(url, headers=headers, params=params)
        except (httpx.RemoteProtocolError, httpx.ReadError, httpx.WriteError):
            return await cls.client().get(url, headers=headers, params=params)
