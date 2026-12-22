import base64
import binascii
import io
import zipfile
from pathlib import Path

import pandas as pd
import xlrd
from openpyxl.utils.exceptions import InvalidFileException

from spokes.Launcher.feature.adapter.outbound.file_storage_adapter import (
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


class FeatureService:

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
                # 숫자도 글자로 읽어 파일에 적힌 모양(예: 935, 007)을 그대로 보여 준다.
                data_frame = pd.read_csv(io.BytesIO(content), encoding=encoding, dtype=str)
                extra_rows = self._count_extra_header_rows(data_frame)
                if extra_rows == 0:
                    return data_frame
                return self._merge_header(
                    pd.read_csv(
                        io.BytesIO(content),
                        encoding=encoding,
                        dtype=str,
                        header=list(range(extra_rows + 1)),
                    )
                )
            except UnicodeDecodeError:
                continue
            except (pd.errors.EmptyDataError, pd.errors.ParserError) as error:
                raise ValueError(f"'{filename}'은(는) 올바른 CSV 형식이 아닙니다.") from error
        raise ValueError(f"'{filename}'의 글자 인코딩을 알 수 없습니다. (UTF-8 또는 CP949만 지원)")

    def _read_excel(self, filename: str, content: bytes, engine: str) -> pd.DataFrame:
        # 첫 번째 시트만 읽는다. 파일은 시트 전체가 원본 그대로 저장된다.
        try:
            raw = pd.read_excel(io.BytesIO(content), sheet_name=0, header=None, engine=engine)
            header_row = self._find_header_row(raw)
            # dtype=object: 빈칸이 있는 열도 숫자 모양(예: 935)을 그대로 둔다.
            data_frame = pd.read_excel(
                io.BytesIO(content), sheet_name=0, header=header_row, engine=engine, dtype=object
            )
            extra_rows = self._count_extra_header_rows(data_frame)
            if extra_rows > 0:
                data_frame = self._merge_header(
                    pd.read_excel(
                        io.BytesIO(content),
                        sheet_name=0,
                        header=list(range(header_row, header_row + extra_rows + 1)),
                        engine=engine,
                        dtype=object,
                    )
                )
        except (
            ValueError,
            KeyError,
            zipfile.BadZipFile,
            InvalidFileException,
            xlrd.XLRDError,
        ) as error:
            raise ValueError(f"'{filename}'은(는) 올바른 엑셀 파일이 아닙니다.") from error

        # 표 왼쪽 여백처럼 이름도 값도 없는 열은 뺀다.
        blank_columns = [
            column
            for column in data_frame.columns
            if str(column).startswith("Unnamed:") and data_frame[column].isna().all()
        ]
        return self._drop_footnotes(data_frame.drop(columns=blank_columns))

    def _drop_footnotes(self, data_frame: pd.DataFrame) -> pd.DataFrame:
        # 표 맨 아래에 붙은 빈 줄과 '※ 참고' 설명 줄은 데이터가 아니므로 뺀다.
        # 한 칸만 채워지고 ※로 시작하는 줄만 빼서, 실제 데이터는 지우지 않는다.
        row_count = len(data_frame)
        while row_count > 0:
            filled = data_frame.iloc[row_count - 1].dropna()
            is_footnote = len(filled) == 1 and str(filled.iloc[0]).strip().startswith("※")
            if len(filled) > 0 and not is_footnote:
                break
            row_count -= 1
        return data_frame.iloc[:row_count]

    def _count_extra_header_rows(self, data_frame: pd.DataFrame) -> int:
        # 공공데이터 표는 열 이름이 여러 줄이고, 첫 칸(예: 범죄별(1))이 줄마다 반복된다.
        # 열 이름 바로 아래에 첫 칸이 열 이름과 같은 줄이 몇 개 이어지는지 센다.
        if data_frame.columns.empty:
            return 0
        count = 0
        for value in data_frame.iloc[:, 0]:
            if value != data_frame.columns[0]:
                break
            count += 1
        return count

    def _merge_header(self, data_frame: pd.DataFrame) -> pd.DataFrame:
        # 여러 줄의 열 이름을 위에서부터 "_"로 잇는다. 바로 위와 같은 글자와 빈칸은 뺀다.
        # (예: 2025 / 계 / 단독주택 → 2025_계_단독주택)
        names: list[str] = []
        for levels in data_frame.columns:
            parts: list[str] = []
            for level in levels:
                text = str(level).strip()
                if not text.startswith("Unnamed:") and (not parts or parts[-1] != text):
                    parts.append(text)
            base_name = "_".join(parts)
            # 이름이 겹치면 값이 덮어써지지 않도록 번호를 붙인다.
            name, number = base_name, 1
            while name in names:
                name = f"{base_name}.{number}"
                number += 1
            names.append(name)
        data_frame.columns = names
        return data_frame

    def _find_header_row(self, raw: pd.DataFrame) -> int:
        # 표 위에 있는 문서 제목·단위 줄은 한 칸만 채워져 있다. 두 칸 이상 채워진 첫 줄을 열 이름으로 쓴다.
        # 그런 줄이 없으면(열이 하나뿐인 표) 첫 줄을 그대로 쓴다.
        filled_counts = raw.notna().sum(axis=1).tolist()
        return next((index for index, count in enumerate(filled_counts) if count >= 2), 0)
