import base64
import os
import tempfile
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from Launcher.feature.infra import file_storage
from main import app

client = TestClient(app)

# 테스트는 로컬 저장소를 쓰고, 실제 data 폴더 대신 임시 폴더에 저장한다.
os.environ["FEATURE_STORAGE"] = "local"
file_storage.LOCAL_DATA_DIR = Path(tempfile.mkdtemp())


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
    # 'age' 열에 빈 값이 있어도 파일에 적힌 그대로 "0"을 보여 준다.
    assert summary["preview_rows"][0] == {"name": "p0", "age": "0"}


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
    # 전체 보기는 저장소에 저장된 파일을 이름으로 읽는다.
    csv_text = "name,age\n" + "".join(f"p{i},{i}\n" for i in range(8))
    client.post(
        "/feature/upload",
        json={"files": [{"filename": "people_all.csv", "content_base64": encode(csv_text)}]},
    )
    response = client.post("/feature/rows", json={"filename": "people_all.csv"})
    assert response.status_code == 200
    body = response.json()
    assert body["filename"] == "people_all.csv"
    assert body["row_count"] == 8
    assert body["columns"] == ["name", "age"]
    assert len(body["rows"]) == 8
    assert body["rows"][7] == {"name": "p7", "age": "7"}


def test_rejects_invalid_rows_request():
    response = client.post("/feature/rows", json={"filename": "a.txt"})
    assert response.status_code == 422


def test_rows_of_missing_file_is_404():
    response = client.post("/feature/rows", json={"filename": "never_uploaded.csv"})
    assert response.status_code == 404


def test_saves_uploaded_csv_to_data_folder():
    csv_text = "a,b\n1,2\n"
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "saved.csv", "content_base64": encode(csv_text)}]},
    )
    assert response.status_code == 200
    saved_path = file_storage.LOCAL_DATA_DIR / "saved.csv"
    assert saved_path.read_text(encoding="utf-8") == csv_text


def test_strips_folder_path_from_filename():
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "../../evil.csv", "content_base64": encode("a\n1\n")}]},
    )
    assert response.status_code == 200
    assert (file_storage.LOCAL_DATA_DIR / "evil.csv").exists()
    assert not (file_storage.LOCAL_DATA_DIR.parent.parent / "evil.csv").exists()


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
    assert not (file_storage.LOCAL_DATA_DIR / "good.csv").exists()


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
    assert (file_storage.LOCAL_DATA_DIR / "seoul.xlsx").read_bytes() == content


def test_returns_all_rows_of_xlsx():
    client.post(
        "/feature/upload",
        json={"files": [{"filename": "seoul_all.xlsx", "content_base64": encode_bytes(make_xlsx())}]},
    )
    response = client.post("/feature/rows", json={"filename": "seoul_all.xlsx"})
    assert response.status_code == 200
    assert len(response.json()["rows"]) == 2


def test_skips_title_rows_above_excel_header():
    import io

    import pandas as pd

    # 공공데이터 엑셀처럼 왼쪽에 빈 열이 있고, 표 위에 제목과 단위 줄이 있다.
    raw = pd.DataFrame(
        [
            [None, "CCTV 설치현황", None],
            [None, "(단위 : 대)", None],
            [None, "구분", "2015년"],
            [None, "종로구", 935],
            [None, "중구", 363],
        ]
    )
    buffer = io.BytesIO()
    raw.to_excel(buffer, index=False, header=False)
    response = client.post(
        "/feature/upload",
        json={"files": [{"filename": "titled.xlsx", "content_base64": encode_bytes(buffer.getvalue())}]},
    )
    assert response.status_code == 200
    summary = response.json()["files"][0]
    assert summary["columns"] == ["구분", "2015년"]
    assert summary["row_count"] == 2
    assert summary["preview_rows"][0] == {"구분": "종로구", "2015년": "935"}


def test_drops_footnotes_below_excel_table():
    import io

    import pandas as pd

    # 표 아래의 빈 줄과 ※ 설명 줄만 빼고, 값이 하나뿐인 데이터 줄은 남긴다.
    raw = pd.DataFrame(
        [
            ["순번", "구분", "2015년"],
            [None, "계", 935],
            [1, "종로구", 935],
            [2, None, None],
            [None, None, None],
            ["※ 참고 : 연도별 누적", None, None],
            ["※ 미연계 수량 제외", None, None],
        ]
    )
    buffer = io.BytesIO()
    raw.to_excel(buffer, index=False, header=False)
    body = {"files": [{"filename": "noted.xlsx", "content_base64": encode_bytes(buffer.getvalue())}]}
    summary = client.post("/feature/upload", json=body).json()["files"][0]
    assert summary["row_count"] == 3
    rows = client.post("/feature/rows", json={"filename": "noted.xlsx"}).json()["rows"]
    assert [row["순번"] for row in rows] == [None, "1", "2"]


def test_merges_repeated_header_rows():
    import io

    import pandas as pd

    # 공공데이터처럼 열 이름이 세 줄이고 첫 칸이 줄마다 반복된다.
    rows = [
        ["범죄별", "2025", "2025"],
        ["범죄별", "계", "계"],
        ["범죄별", "소계", "단독주택"],
        ["살인", 123, None],
        ["강도", 87, 4],
    ]
    csv_text = "\n".join(",".join("" if v is None else str(v) for v in row) for row in rows)
    buffer = io.BytesIO()
    pd.DataFrame(rows).to_excel(buffer, index=False, header=False)
    for filename, content in (
        ("crime.csv", csv_text.encode("utf-8-sig")),
        ("crime.xlsx", buffer.getvalue()),
    ):
        response = client.post(
            "/feature/upload",
            json={"files": [{"filename": filename, "content_base64": encode_bytes(content)}]},
        )
        assert response.status_code == 200, filename
        summary = response.json()["files"][0]
        assert summary["columns"] == ["범죄별", "2025_계_소계", "2025_계_단독주택"], filename
        assert summary["preview_rows"] == [
            {"범죄별": "살인", "2025_계_소계": "123", "2025_계_단독주택": None},
            {"범죄별": "강도", "2025_계_소계": "87", "2025_계_단독주택": "4"},
        ], filename


def test_rejects_broken_excel_files():
    for filename in ("broken.xlsx", "broken.xls"):
        response = client.post(
            "/feature/upload",
            json={"files": [{"filename": filename, "content_base64": encode("not excel")}]},
        )
        assert response.status_code == 422, filename
        assert not (file_storage.LOCAL_DATA_DIR / filename).exists()


def test_cleans_three_row_population_header():
    import io

    import pandas as pd

    from Launcher.feature.service import population_service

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
    (file_storage.LOCAL_DATA_DIR / "pop_2018_2q.xlsx").write_bytes(buffer.getvalue())

    saved_path = population_service.PopulationService().clean_header("pop_2018_2q.xlsx")

    assert saved_path.name == "pop_2018_2q_clean.csv"
    cleaned = pd.read_csv(saved_path, encoding="utf-8-sig")
    assert list(cleaned.columns) == ["기간", "자치구", "인구_합계_계", "인구_한국인_남자", "세대당인구"]
    assert list(cleaned["자치구"]) == ["종로구", "중구"]
    assert list(cleaned["인구_합계_계"]) == [10, 20]


def test_read_only_filesystem_returns_502():
    # Vercel처럼 파일시스템이 읽기 전용이면 로컬 저장소는 실패를 502로 알린다.
    original = file_storage.LOCAL_DATA_DIR
    read_only_file = Path(tempfile.mkdtemp()) / "not_a_folder"
    read_only_file.write_text("x")
    file_storage.LOCAL_DATA_DIR = read_only_file  # 폴더 자리에 파일이 있어 쓰기가 OSError로 실패한다
    try:
        response = client.post(
            "/feature/upload",
            json={"files": [{"filename": "a.csv", "content_base64": encode("a\n1\n")}]},
        )
    finally:
        file_storage.LOCAL_DATA_DIR = original
    assert response.status_code == 502


def test_supabase_storage_without_settings_returns_503():
    saved = {name: os.environ.pop(name, None) for name in ("SUPABASE_URL", "SUPABASE_SECRET_KEY")}
    os.environ["FEATURE_STORAGE"] = "supabase"
    try:
        response = client.post("/feature/rows", json={"filename": "a.csv"})
    finally:
        os.environ["FEATURE_STORAGE"] = "local"
        for name, value in saved.items():
            if value is not None:
                os.environ[name] = value
    assert response.status_code == 503


def test_supabase_storage_saves_and_loads_through_storage_api():
    from Launcher.feature.service.feature_service import FeatureService

    objects: dict[str, bytes] = {}
    requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        path = request.url.path
        if request.method == "POST":
            objects[path.split("/object/")[1]] = request.content
            return httpx.Response(200, json={"Key": path})
        key = path.split("/object/authenticated/")[1]
        if key not in objects:
            return httpx.Response(400, json={"statusCode": "404", "error": "not_found", "message": "Object not found"})
        return httpx.Response(200, content=objects[key])

    storage = file_storage.SupabaseFileStorage(
        "https://example.supabase.co",
        "sb_secret_test",
        "feature-uploads",
        client=httpx.Client(transport=httpx.MockTransport(handler)),
    )
    service = FeatureService(storage)

    summary = service.save_files([{"filename": "인구.csv", "content_base64": encode("a,b\n1,2\n")}])
    assert summary["files"][0]["columns"] == ["a", "b"]
    upload_request = requests[0]
    assert upload_request.url.path.startswith("/storage/v1/object/feature-uploads/")
    assert upload_request.url.path.endswith(".csv")
    assert upload_request.url.path.isascii()  # 한글 파일 이름도 ASCII 키로 바뀐다
    assert upload_request.headers["x-upsert"] == "true"
    assert upload_request.headers["apikey"] == "sb_secret_test"
    assert "authorization" not in upload_request.headers

    rows = service.extract_all_rows("인구.csv")
    assert rows["rows"] == [{"a": "1", "b": "2"}]

    try:
        service.extract_all_rows("없음.csv")
    except FileNotFoundError:
        pass
    else:
        raise AssertionError("없는 파일은 FileNotFoundError여야 한다")
