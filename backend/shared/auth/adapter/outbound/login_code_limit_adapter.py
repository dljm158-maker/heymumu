import math
import time

from shared.auth.domain.constants.auth_constant import AuthConstant


class LoginCodeLimitAdapter:
    """로그인 번호의 요청·확인 횟수를 메일별로 센다. 서버 메모리에만 두고 DB와 로그에는 남기지 않는다.
    서버가 다시 켜지거나 여러 대면 따로 세므로, Supabase의 자체 제한과 함께 쓴다. 번호 자체는 다루지 않는다."""

    _requests: dict[str, list[float]] = {}
    _attempts: dict[str, list[float]] = {}

    def __init__(self):
        pass

    def resend_wait(self, email: str) -> int:
        """번호를 다시 보낼 수 있을 때까지 남은 초. 바로 보낼 수 있으면 0."""
        sent = self._requests.get(email)
        if not sent:
            return 0
        return max(0, math.ceil(sent[-1] + AuthConstant.CODE_RESEND_SECONDS - self._now()))

    def allow_request(self, email: str) -> bool:
        return self._count(self._requests, email, AuthConstant.CODE_REQUEST_LIMIT, AuthConstant.CODE_REQUEST_WINDOW_SECONDS)

    def allow_attempt(self, email: str) -> bool:
        return self._count(self._attempts, email, AuthConstant.CODE_ATTEMPT_LIMIT, AuthConstant.CODE_ATTEMPT_WINDOW_SECONDS)

    def clear_attempts(self, email: str) -> None:
        self._attempts.pop(email, None)

    def _count(self, store: dict[str, list[float]], email: str, limit: int, window: int) -> bool:
        """제한 안이면 한 번 세고 True. 오래된 기록은 이때 함께 지운다."""
        now = self._now()
        for key in list(store):
            store[key] = [moment for moment in store[key] if now - moment < window]
            if not store[key]:
                del store[key]
        if len(store.get(email, [])) >= limit:
            return False
        store.setdefault(email, []).append(now)
        return True

    @staticmethod
    def _now() -> float:
        return time.monotonic()
