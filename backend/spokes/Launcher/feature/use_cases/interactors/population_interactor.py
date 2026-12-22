# 서울시 자치구별 인구 엑셀(pop_in_seoul*.xls)의 3줄 헤더를 1줄로 정리해
# 로컬 data 폴더(backend/spokes/Launcher/feature/data)에 '{원본 이름}_clean.csv'로 저장한다. 원본 파일은 바꾸지 않는다.
#
# 단독 실행 (backend 폴더에서, data 폴더에 있는 파일 이름을 넣는다):
#   python -m spokes.Launcher.feature.use_cases.interactors.population_interactor pop_in_seoul.xls
from pathlib import Path

import pandas as pd

from spokes.Launcher.feature.adapter.outbound import file_storage_adapter as file_storage
from spokes.Launcher.feature.use_cases.interactors.feature_interactor import EXCEL_ENGINES

# 맨 위 3줄이 헤더다. (예: 인구 / 합계 / 계)
HEADER_ROWS = 3
# 글자로 두는 열. 나머지 열은 숫자로 바꾼다.
TEXT_COLUMNS = ("기간", "자치구")
# 서울시 전체 합계 줄. 자치구를 더하면 같은 값이 되므로 빼서 이중 집계를 막는다.
TOTAL_ROW_NAME = "합계"


class PopulationService:

    def clean_header(self, filename: str) -> Path:
        # data 폴더의 엑셀 파일을 읽어 헤더를 합치고 정리한 CSV의 경로를 돌려준다.
        # 로컬에서 직접 실행하는 정리 도구라 저장소 설정과 상관없이 로컬 data 폴더를 쓴다.
        source = file_storage.LOCAL_DATA_DIR / Path(filename).name
        engine = EXCEL_ENGINES.get(source.suffix.lower())
        if engine is None:
            raise ValueError(f"'{source.name}'은(는) 엑셀(.xlsx, .xls) 파일이 아닙니다.")
        if not source.is_file():
            raise FileNotFoundError(f"data 폴더에 '{source.name}' 파일이 없습니다.")

        raw = pd.read_excel(source, sheet_name=0, header=None, engine=engine)
        columns = self._merge_header(raw)

        data = raw.iloc[HEADER_ROWS:].copy()
        data.columns = columns
        data = data.dropna(how="all")  # 빈 줄
        data = data[data["자치구"] != TOTAL_ROW_NAME]
        for column in columns:
            if column not in TEXT_COLUMNS:
                data[column] = pd.to_numeric(data[column])
        data = data.reset_index(drop=True)

        target = source.with_name(f"{source.stem}_clean.csv")
        # 엑셀에서 열어도 한글이 깨지지 않도록 utf-8-sig로 저장한다.
        data.to_csv(target, index=False, encoding="utf-8-sig")
        return target

    def _merge_header(self, raw: pd.DataFrame) -> list[str]:
        # 열마다 헤더 3줄을 위에서부터 읽고, 바로 위와 같은 글자는 빼고 "_"로 잇는다.
        # (예: 인구/합계/계 → 인구_합계_계, 세대당인구/세대당인구/세대당인구 → 세대당인구)
        columns = []
        for index in range(raw.shape[1]):
            parts: list[str] = []
            for value in raw.iloc[:HEADER_ROWS, index]:
                text = "" if pd.isna(value) else str(value).strip()
                if text and (not parts or parts[-1] != text):
                    parts.append(text)
            columns.append("_".join(parts))
        return columns


if __name__ == "__main__":
    import sys

    if len(sys.argv) != 2:
        print("사용법: python -m spokes.Launcher.feature.use_cases.interactors.population_interactor <data 폴더의 엑셀 파일 이름>")
        sys.exit(1)
    try:
        saved_path = PopulationService().clean_header(sys.argv[1])
    except (ValueError, FileNotFoundError) as error:
        print(f"실패: {error}")
        sys.exit(1)
    print(f"저장 완료: {saved_path}")
