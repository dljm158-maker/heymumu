from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent.parent.parent / "data" / "cctv.xlsx" # seoul/data/cctv.xlsx


class CctvModel:

    def __init__(self):
        pass

    def extract_district_counts(self) -> pd.DataFrame:
        """Return the 2025 CCTV count of each district, without the total row."""
        data = pd.read_excel(DATA_PATH, header=2, usecols=["구분", "2025년"]) # 1~2행은 제목과 단위 설명
        data = data.rename(columns={"구분": "district", "2025년": "cctv_count"})
        data = data.dropna(subset=["district"]) # 표 아래 각주 행 제거
        data = data[data["district"] != "계"] # 합계 행 제거
        return data.astype({"cctv_count": int}).reset_index(drop=True)
