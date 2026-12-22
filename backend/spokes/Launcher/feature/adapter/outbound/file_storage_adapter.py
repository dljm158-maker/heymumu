# 인프라 계층: 업로드 파일을 어디에 저장하고 읽을지 정하는 저장소 어댑터.
# 서비스는 save()/load()만 부르고, 실제 저장 위치는 FEATURE_STORAGE 환경 변수로 바꾼다.
#   FEATURE_STORAGE=local    (기본값) backend/spokes/Launcher/feature/data 폴더 — 로컬 개발용
#   FEATURE_STORAGE=supabase Supabase Storage 버킷 — 배포용 (Vercel은 파일시스템이 읽기 전용)
# 키 값은 코드에 두지 않고 backend/.env 또는 Vercel 환경 변수에서만 읽는다.
import base64
import logging
import os
from pathlib import Path

import httpx

logger = logging.getLogger(__name__)

LOCAL_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data"
DEFAULT_BUCKET = "feature-uploads"
REQUEST_TIMEOUT_SECONDS = 15.0


class StorageConfigError(Exception):
    # 저장소 설정(환경 변수)이 빠졌거나 잘못됨 → 503
    pass


class StorageError(Exception):
    # 저장소에 쓰거나 읽다가 실패함 → 502
    pass


class LocalFileStorage:

    def __init__(self, data_dir: Path | None = None) -> None:
        self._data_dir = data_dir or LOCAL_DATA_DIR

    def save(self, filename: str, content: bytes) -> None:
        try:
            self._data_dir.mkdir(exist_ok=True)
            (self._data_dir / filename).write_bytes(content)
        except OSError as error:
            # Vercel처럼 읽기 전용 파일시스템이면 여기서 [Errno 30]이 난다.
            logger.exception("로컬 파일 저장 실패: %s", filename)
            raise StorageError("파일을 서버에 저장하지 못했습니다.") from error

    def load(self, filename: str) -> bytes:
        path = self._data_dir / filename
        if not path.is_file():
            raise FileNotFoundError(filename)
        try:
            return path.read_bytes()
        except OSError as error:
            logger.exception("로컬 파일 읽기 실패: %s", filename)
            raise StorageError("저장된 파일을 읽지 못했습니다.") from error


class SupabaseFileStorage:

    def __init__(
        self, url: str, secret_key: str, bucket: str, client: httpx.Client | None = None
    ) -> None:
        self._base_url = f"{url.rstrip('/')}/storage/v1/object"
        self._bucket = bucket
        headers = {"apikey": secret_key}
        # 예전 service_role 키(JWT, "eyJ"로 시작)는 Authorization에도 넣는다.
        # 새 secret 키(sb_secret_...)는 apikey 헤더만 쓴다.
        if secret_key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {secret_key}"
        self._client = client or httpx.Client(timeout=REQUEST_TIMEOUT_SECONDS)
        self._headers = headers

    def save(self, filename: str, content: bytes) -> None:
        url = f"{self._base_url}/{self._bucket}/{self._object_key(filename)}"
        try:
            response = self._client.post(
                url,
                content=content,
                headers={
                    **self._headers,
                    "Content-Type": "application/octet-stream",
                    "x-upsert": "true",  # 같은 이름은 덮어쓴다
                },
            )
        except httpx.HTTPError as error:
            logger.exception("Supabase Storage 연결 실패: %s", filename)
            raise StorageError("파일 저장소에 연결할 수 없습니다.") from error
        if not response.is_success:
            logger.error(
                "Supabase Storage 저장 실패: %s HTTP %s %s",
                filename,
                response.status_code,
                response.text[:300],
            )
            raise StorageError(f"파일을 저장소에 저장하지 못했습니다. (HTTP {response.status_code})")

    def load(self, filename: str) -> bytes:
        url = f"{self._base_url}/authenticated/{self._bucket}/{self._object_key(filename)}"
        try:
            response = self._client.get(url, headers=self._headers)
        except httpx.HTTPError as error:
            logger.exception("Supabase Storage 연결 실패: %s", filename)
            raise StorageError("파일 저장소에 연결할 수 없습니다.") from error
        # 없는 파일은 404, 또는 400 + "not_found"/"Object not found"로 온다.
        if response.status_code == 404 or (
            response.status_code == 400 and "not" in response.text.lower() and "found" in response.text.lower()
        ):
            raise FileNotFoundError(filename)
        if not response.is_success:
            logger.error(
                "Supabase Storage 읽기 실패: %s HTTP %s %s",
                filename,
                response.status_code,
                response.text[:300],
            )
            raise StorageError(f"저장된 파일을 읽지 못했습니다. (HTTP {response.status_code})")
        return response.content

    def _object_key(self, filename: str) -> str:
        # Supabase Storage는 한글 등 ASCII가 아닌 객체 이름을 받지 않으므로,
        # 파일 이름을 URL에 안전한 base64로 바꿔 저장한다. (같은 이름 → 같은 키라 덮어쓰기·조회가 된다)
        encoded = base64.urlsafe_b64encode(filename.encode("utf-8")).decode().rstrip("=")
        return f"{encoded}{Path(filename).suffix.lower()}"


def get_file_storage() -> LocalFileStorage | SupabaseFileStorage:
    # 요청마다 환경 변수를 읽는다. (main.py가 .env를 불러온 뒤에 읽히도록)
    mode = os.getenv("FEATURE_STORAGE", "local").strip().lower()
    if mode == "local":
        return LocalFileStorage()
    if mode == "supabase":
        url = os.getenv("SUPABASE_URL", "").strip()
        secret_key = os.getenv("SUPABASE_SECRET_KEY", "").strip()
        if not url or not secret_key:
            raise StorageConfigError(
                "서버에 SUPABASE_URL과 SUPABASE_SECRET_KEY를 설정해 주세요."
            )
        bucket = os.getenv("FEATURE_STORAGE_BUCKET", DEFAULT_BUCKET).strip() or DEFAULT_BUCKET
        return SupabaseFileStorage(url, secret_key, bucket)
    raise StorageConfigError("FEATURE_STORAGE는 local 또는 supabase여야 합니다.")
