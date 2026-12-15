import base64
import binascii
import io
import zipfile
from pathlib import Path

import pandas as pd
import xlrd
from openpyxl.utils.exceptions import InvalidFileException

from Launcher.feature.infra.file_storage import (
    LocalFileStorage,
    SupabaseFileStorage,
    get_file_storage,
)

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

    def __init__(self, storage: LocalFileStorage | SupabaseFileStorage | None = None) -> None:
        # 저장 위치(로컬 data 폴더 또는 Supabase Storage)는 인프라 계층 저장소 어댑터가 정한다.
        self._storage = storage or get_file_storage()

    def save_files(self, files: list[dict]) -> dict:
        # 올린 CSV·엑셀 파일을 원본 그대로 저장소에 저장하고, 저장소에서 다시 읽어
        # 파일마다 행·열 수, 열 이름, 앞 5행을 정리한다.
        # 모든 파일을 먼저 검사해, 하나라도 잘못되면 아무것도 저장하지 않는다. 같은 이름의 파일은 덮어쓴다.
        loaded_files = [self._load_file(file) for file in files]
        for filename, content, _ in loaded_files:
            self._storage.save(filename, content)
        return {
            "files": [
                self._summarize(filename, self._read_table(filename, self._storage.load(filename)))
                for filename, _, _ in loaded_files
            ]
        }

    def extract_all_rows(self, filename: str) -> dict:
        # 전체 보기: 저장소에 저장된 파일 하나의 모든 행을 돌려준다. (엑셀은 첫 번째 시트)
        filename = self._check_filename(filename)
        data_frame = self._read_table(filename, self._storage.load(filename))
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
        # 파일 이름·형식·크기를 확인하고 표로 읽는다.
        filename = self._check_filename(file["filename"])

        try:
            content = base64.b64decode(file["content_base64"], validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError(f"'{filename}' 파일을 읽을 수 없습니다.") from error
        if not content:
            raise ValueError(f"'{filename}' 파일이 비어 있습니다.")
        if len(content) > UPLOAD_MAX_FILE_BYTES:
            raise ValueError(f"'{filename}' 파일이 10MB를 넘습니다.")

        return filename, content, self._read_table(filename, content)

    def _check_filename(self, filename: str) -> str:
        # 이름에서 폴더 경로는 떼어 내고, 올릴 수 있는 형식인지 확인한다.
        filename = Path(filename.replace("\\", "/")).name
        if not filename.lower().endswith(ACCEPTED_EXTENSIONS):
            raise ValueError(
                f"'{filename}'은(는) 올릴 수 없는 형식입니다. (CSV, 엑셀 .xlsx·.xls만 가능)"
            )
        return filename

    def _read_table(self, filename: str, content: bytes) -> pd.DataFrame:
        extension = Path(filename).suffix.lower()
        if extension in EXCEL_ENGINES:
            return self._read_excel(filename, content, EXCEL_ENGINES[extension])
        return self._read_csv(filename, content)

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
