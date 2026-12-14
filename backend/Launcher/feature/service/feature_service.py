import base64
import binascii
import io
import zipfile
from pathlib import Path

import pandas as pd
import xlrd
from openpyxl.utils.exceptions import InvalidFileException

# 업로드한 CSV·엑셀 파일을 저장하는 폴더 (backend/Launcher/feature/data)
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
# 파일 한 개의 최대 크기 (프런트 file-upload.tsx의 MAX_FILE_BYTES와 같다)
UPLOAD_MAX_FILE_BYTES = 10 * 1024 * 1024
PREVIEW_ROW_COUNT = 5
# 한글 CSV는 엑셀에서 저장하면 cp949인 경우가 많아 utf-8이 안 되면 cp949로 다시 읽는다.
CSV_ENCODINGS = ("utf-8-sig", "cp949")
# 올릴 수 있는 확장자 → 엑셀을 읽을 라이브러리 (CSV는 pandas가 직접 읽는다)
# .xlsx(엑셀 2007 이후)는 openpyxl, .xls(엑셀 97-2003)는 xlrd로 읽는다.
EXCEL_ENGINES = {".xlsx": "openpyxl", ".xls": "xlrd"}
ACCEPTED_EXTENSIONS = (".csv", *EXCEL_ENGINES)


class UploadService:

    def save_files(self, files: list[dict]) -> dict:
        # 올린 CSV·엑셀 파일을 원본 그대로 data 폴더에 저장하고, 파일마다 행·열 수, 열 이름, 앞 5행을 정리한다.
        # 모든 파일을 먼저 검사해, 하나라도 잘못되면 아무것도 저장하지 않는다. 같은 이름의 파일은 덮어쓴다.
        loaded_files = [self._load_file(file) for file in files]
        DATA_DIR.mkdir(exist_ok=True)
        for filename, content, _ in loaded_files:
            (DATA_DIR / filename).write_bytes(content)
        return {
            "files": [
                self._summarize(filename, data_frame)
                for filename, _, data_frame in loaded_files
            ]
        }

    def extract_all_rows(self, file: dict) -> dict:
        # 전체 보기: 올린 CSV 파일 하나의 모든 행을 돌려준다. 파일은 저장하지 않는다.
        filename, _, data_frame = self._load_file(file)
        columns = [str(column) for column in data_frame.columns]
        return {
            "filename": filename,
            "row_count": len(data_frame),
            "columns": columns,
            "rows": self._to_rows(columns, data_frame),
        }

    def _summarize(self, filename: str, data_frame: pd.DataFrame) -> dict:
        columns = [str(column) for column in data_frame.columns]
        return {
            "filename": filename,
            "row_count": len(data_frame),
            "column_count": len(columns),
            "columns": columns,
            "preview_rows": self._to_rows(columns, data_frame.head(PREVIEW_ROW_COUNT)),
        }

    def _load_file(self, file: dict) -> tuple[str, bytes, pd.DataFrame]:
        # 파일 이름·형식·크기를 확인하고 표로 읽는다. 이름에서 폴더 경로는 떼어 낸다.
        filename = Path(file["filename"].replace("\\", "/")).name
        if not filename.lower().endswith(ACCEPTED_EXTENSIONS):
            raise ValueError(
                f"'{filename}'은(는) 올릴 수 없는 형식입니다. (CSV, 엑셀 .xlsx·.xls만 가능)"
            )

        try:
            content = base64.b64decode(file["content_base64"], validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError(f"'{filename}' 파일을 읽을 수 없습니다.") from error
        if not content:
            raise ValueError(f"'{filename}' 파일이 비어 있습니다.")
        if len(content) > UPLOAD_MAX_FILE_BYTES:
            raise ValueError(f"'{filename}' 파일이 10MB를 넘습니다.")

        extension = Path(filename).suffix.lower()
        if extension in EXCEL_ENGINES:
            return filename, content, self._read_excel(filename, content, EXCEL_ENGINES[extension])
        return filename, content, self._read_csv(filename, content)

    def _to_rows(self, columns: list[str], data_frame: pd.DataFrame) -> list[dict]:
        # 행마다 {열 이름: 글자 값} 딕셔너리로 바꾼다. 빈 값은 None.
        return [
            {
                column: None if pd.isna(value) else str(value)
                for column, value in zip(columns, row)
            }
            for row in data_frame.itertuples(index=False, name=None)
        ]

    def _read_csv(self, filename: str, content: bytes) -> pd.DataFrame:
        for encoding in CSV_ENCODINGS:
            try:
                return pd.read_csv(io.BytesIO(content), encoding=encoding)
            except UnicodeDecodeError:
                continue
            except (pd.errors.EmptyDataError, pd.errors.ParserError) as error:
                raise ValueError(f"'{filename}'은(는) 올바른 CSV 형식이 아닙니다.") from error
        raise ValueError(f"'{filename}'의 글자 인코딩을 알 수 없습니다. (UTF-8 또는 CP949만 지원)")

    def _read_excel(self, filename: str, content: bytes, engine: str) -> pd.DataFrame:
        # 첫 번째 시트만 읽는다. 파일은 시트 전체가 원본 그대로 저장된다.
        try:
            return pd.read_excel(io.BytesIO(content), sheet_name=0, engine=engine)
        except (
            ValueError,
            KeyError,
            zipfile.BadZipFile,
            InvalidFileException,
            xlrd.XLRDError,
        ) as error:
            raise ValueError(f"'{filename}'은(는) 올바른 엑셀 파일이 아닙니다.") from error
