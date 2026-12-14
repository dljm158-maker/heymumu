import base64
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient

from Launcher.feature.service import feature_service
from main import app

client = TestClient(app)

# 테스트 파일이 실제 data 폴더에 저장되지 않도록 임시 폴더로 바꾼다.
feature_service.DATA_DIR = Path(tempfile.mkdtemp())


def encode(text: str, encoding: str = "utf-8") -> str:
    return base64.b64encode(text.encode(encoding)).decode()


def test_summarizes_uploaded_csv():
    csv_text = "name,age\n" + "".join(f"p{i},{i}\n" for i in range(7)) + "q,\n"
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "people.csv", "content_base64": encode(csv_text)}]},
    )
    assert response.status_code == 200
    summary = response.json()["files"][0]
    assert summary["filename"] == "people.csv"
    assert summary["row_count"] == 8
    assert summary["column_count"] == 2
    assert summary["columns"] == ["name", "age"]
    assert len(summary["preview_rows"]) == 5
    # 'age' 열에 빈 값이 있어 pandas가 실수로 읽으므로 0은 "0.0"이 된다.
    assert summary["preview_rows"][0] == {"name": "p0", "age": "0.0"}


def test_reads_korean_cp949_csv():
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "한글.csv", "content_base64": encode("이름,나이\n철수,10\n", "cp949")}]},
    )
    assert response.status_code == 200
    assert response.json()["files"][0]["columns"] == ["이름", "나이"]


def test_missing_value_becomes_null():
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "a.csv", "content_base64": encode("a,b\n1,\n")}]},
    )
    assert response.status_code == 200
    assert response.json()["files"][0]["preview_rows"] == [{"a": "1", "b": None}]


def test_rejects_invalid_uploads():
    bad_requests = [
        {"files": []},
        {"files": [{"filename": "a.txt", "content_base64": encode("a,b\n1,2\n")}]},
        {"files": [{"filename": "a.csv", "content_base64": "!!"}]},
        {"files": [{"filename": "a.csv", "content_base64": encode("")}]},
        {"files": [{"filename": "a.csv", "content_base64": encode("a\n1\n")}] * 6},
    ]
    for body in bad_requests:
        response = client.post("/feature/upload", json=body)
        assert response.status_code == 422, body


def test_returns_all_rows():
    csv_text = "name,age\n" + "".join(f"p{i},{i}\n" for i in range(8))
    response = client.post(
        "/feature/rows",
        json={"file": {"filename": "people.csv", "content_base64": encode(csv_text)}},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["filename"] == "people.csv"
    assert body["row_count"] == 8
    assert body["columns"] == ["name", "age"]
    assert len(body["rows"]) == 8
    assert body["rows"][7] == {"name": "p7", "age": "7"}


def test_rejects_invalid_rows_request():
    response = client.post(
        "/feature/rows",
        json={"file": {"filename": "a.txt", "content_base64": encode("a\n1\n")}},
    )
    assert response.status_code == 422


def test_saves_uploaded_csv_to_data_folder():
    csv_text = "a,b\n1,2\n"
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "saved.csv", "content_base64": encode(csv_text)}]},
    )
    assert response.status_code == 200
    saved_path = feature_service.DATA_DIR / "saved.csv"
    assert saved_path.read_text(encoding="utf-8") == csv_text


def test_strips_folder_path_from_filename():
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "../../evil.csv", "content_base64": encode("a\n1\n")}]},
    )
    assert response.status_code == 200
    assert (feature_service.DATA_DIR / "evil.csv").exists()
    assert not (feature_service.DATA_DIR.parent.parent / "evil.csv").exists()


def test_saves_nothing_when_any_file_is_invalid():
    response = client.post(
        "/feature/upload",
        json={
            "files": [
                {"filename": "good.csv", "content_base64": encode("a\n1\n")},
                {"filename": "bad.csv", "content_base64": encode("")},
            ]
        },
    )
    assert response.status_code == 422
    assert not (feature_service.DATA_DIR / "good.csv").exists()


def encode_bytes(content: bytes) -> str:
    return base64.b64encode(content).decode()


def make_xlsx() -> bytes:
    import io

    import pandas as pd

    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        pd.DataFrame({"gu": ["강남구", "종로구"], "people": [10, 20]}).to_excel(
            writer, sheet_name="first", index=False
        )
        pd.DataFrame({"other": [1]}).to_excel(writer, sheet_name="second", index=False)
    return buffer.getvalue()


def test_saves_and_summarizes_xlsx_first_sheet():
    content = make_xlsx()
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "seoul.xlsx", "content_base64": encode_bytes(content)}]},
    )
    assert response.status_code == 200
    summary = response.json()["files"][0]
    assert summary["columns"] == ["gu", "people"]
    assert summary["row_count"] == 2
    assert summary["preview_rows"][0] == {"gu": "강남구", "people": "10"}
    assert (feature_service.DATA_DIR / "seoul.xlsx").read_bytes() == content


def test_returns_all_rows_of_xlsx():
    response = client.post(
        "/feature/rows",
        json={"file": {"filename": "seoul.xlsx", "content_base64": encode_bytes(make_xlsx())}},
    )
    assert response.status_code == 200
    assert len(response.json()["rows"]) == 2


def test_rejects_broken_excel_files():
    for filename in ("broken.xlsx", "broken.xls"):
        response = client.post(
            "/feature/upload",
            json={"files": [{"filename": filename, "content_base64": encode("not excel")}]},
        )
        assert response.status_code == 422, filename
        assert not (feature_service.DATA_DIR / filename).exists()


def test_cleans_three_row_population_header():
    import io

    import pandas as pd

    from Launcher.feature.service import population_service

    population_service.DATA_DIR = feature_service.DATA_DIR
    raw = pd.DataFrame(
        [
            ["기간", "자치구", "인구", "인구", "세대당인구"],
            ["기간", "자치구", "합계", "한국인", "세대당인구"],
            ["기간", "자치구", "계", "남자", "세대당인구"],
            ["2018.2/4", "합계", 30, 14, 2.3],
            ["2018.2/4", "종로구", 10, 5, 2.1],
            ["2018.2/4", "중구", 20, 9, 2.0],
            [None, None, None, None, None],
        ]
    )
    buffer = io.BytesIO()
    raw.to_excel(buffer, header=False, index=False, engine="openpyxl")
    (feature_service.DATA_DIR / "pop_2018_2q.xlsx").write_bytes(buffer.getvalue())

    saved_path = population_service.PopulationService().clean_header("pop_2018_2q.xlsx")

    assert saved_path.name == "pop_2018_2q_clean.csv"
    cleaned = pd.read_csv(saved_path, encoding="utf-8-sig")
    assert list(cleaned.columns) == ["기간", "자치구", "인구_합계_계", "인구_한국인_남자", "세대당인구"]
    assert list(cleaned["자치구"]) == ["종로구", "중구"]
    assert list(cleaned["인구_합계_계"]) == [10, 20]
