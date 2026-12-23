import base64

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app
from shared.auth.adapter.inbound.api.v1.schema.auth_schema import GoogleUser
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService
from spokes.Launcher.feature.adapter.outbound.file_storage_adapter import LocalFileStorage
from spokes.Launcher.feature.use_cases.interactors import feature_interactor

# 피처 업로드·조회 API의 관리자 잠금 테스트. 가짜 계정과 임시 폴더만 쓰고, 실제 Supabase와 data 폴더에는 닿지 않는다.
ADMIN_EMAIL = "admin@example.com"
CSV = "이름,점수\n가,1\n나,2\n".encode("utf-8")
UPLOAD_BODY = {"files": [{"filename": "sample.csv", "content_base64": base64.b64encode(CSV).decode()}]}
ROWS_BODY = {"filename": "sample.csv"}

client = TestClient(app)


@pytest.fixture(autouse=True)
def storage(monkeypatch, tmp_path):
    """저장소를 임시 폴더로 바꾸고, 저장소를 연 횟수를 센다. 외부 통신은 막는다."""
    opened = []

    def fake_storage():
        opened.append(True)
        return LocalFileStorage(tmp_path)

    async def no_network(self, *args, **kwargs):
        raise AssertionError("external request is not allowed in tests")

    monkeypatch.setenv("ADMIN_EMAIL", ADMIN_EMAIL)
    monkeypatch.setattr(feature_interactor, "get_file_storage", fake_storage)
    monkeypatch.setattr(httpx.AsyncClient, "send", no_network)
    return tmp_path, opened


def log_in(monkeypatch, email, email_verified=True):
    async def fake_session(self, access_token, refresh_token):
        user = GoogleUser(name="tester", email=email, email_verified=email_verified, user_id="u1", password_set=True)
        return user, "token", None

    monkeypatch.setattr(GoogleAuthService, "get_current_session", fake_session)


@pytest.mark.parametrize("path,body", [("/feature/upload", UPLOAD_BODY), ("/feature/rows", ROWS_BODY)])
def test_requires_login(storage, path, body):
    folder, opened = storage
    (folder / "sample.csv").write_bytes(b"old\n1\n")
    response = client.post(path, json=body)
    assert response.status_code == 401
    assert opened == []
    assert [(file.name, file.read_bytes()) for file in folder.iterdir()] == [("sample.csv", b"old\n1\n")]


@pytest.mark.parametrize("email,email_verified", [("member@example.com", True), (ADMIN_EMAIL, False)])
@pytest.mark.parametrize("path,body", [("/feature/upload", UPLOAD_BODY), ("/feature/rows", ROWS_BODY)])
def test_rejects_non_admin(monkeypatch, storage, path, body, email, email_verified):
    folder, opened = storage
    log_in(monkeypatch, email, email_verified)
    response = client.post(path, json=body)
    assert response.status_code == 403
    assert "files" not in response.json() and "rows" not in response.json()
    assert opened == []
    assert list(folder.iterdir()) == []


def test_admin_uploads_and_reads_rows(monkeypatch, storage):
    folder, _ = storage
    log_in(monkeypatch, ADMIN_EMAIL)

    uploaded = client.post("/feature/upload", json=UPLOAD_BODY)
    assert uploaded.status_code == 200
    assert uploaded.json() == {
        "files": [
            {
                "filename": "sample.csv",
                "row_count": 2,
                "column_count": 2,
                "columns": ["이름", "점수"],
                "preview_rows": [{"이름": "가", "점수": "1"}, {"이름": "나", "점수": "2"}],
            }
        ]
    }
    assert (folder / "sample.csv").read_bytes() == CSV

    rows = client.post("/feature/rows", json=ROWS_BODY)
    assert rows.status_code == 200
    assert rows.json()["row_count"] == 2
    assert rows.json()["rows"] == [{"이름": "가", "점수": "1"}, {"이름": "나", "점수": "2"}]


def test_admin_still_gets_input_errors(monkeypatch):
    log_in(monkeypatch, ADMIN_EMAIL)
    assert client.post("/feature/upload", json={"files": []}).status_code == 422
    assert client.post("/feature/rows", json={"filename": "missing.csv"}).status_code == 404
