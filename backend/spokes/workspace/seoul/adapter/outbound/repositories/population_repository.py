from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent.parent.parent / "data" / "population.csv" # seoul/data/population.csv


class PopulationModel:

    def __init__(self):
        pass

    def extract_district_populations(self) -> pd.DataFrame:
        """Return the 2025 household and population counts of each district, without the total row."""
        data = pd.read_csv(DATA_PATH, skiprows=[1]) # 2행은 영문 코드 헤더(stats_yr, sigungu_nm, ...)
        data = data[(data["통계연도"] == 2025) & (data["구명"] != "계")] # 합계 행 제거
        data = data[["구명", "세대수", "인구수"]].rename(
            columns={"구명": "district", "세대수": "household_count", "인구수": "population_count"}
        )
        return data.reset_index(drop=True)
