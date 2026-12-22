from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).resolve().parent.parent.parent.parent / "data" / "crime.csv" # seoul/data/crime.csv


class CrimeModel:

    def __init__(self):
        pass

    def extract_district_crimes(self) -> pd.DataFrame:
        """Return the 2021 occurrence count of each crime type in each district."""
        data = pd.read_csv(DATA_PATH, skiprows=[1]) # 2행은 영문 코드 헤더(yr, signgu, ...)
        data = data[data["기준년"] == 2021]
        data = data[["시군구", "범죄별", "발생(건)"]].rename(
            columns={"시군구": "district", "범죄별": "crime_type", "발생(건)": "occurrence_count"}
        )
        return data.astype({"occurrence_count": int}).reset_index(drop=True) # 다른 연도의 빈 값 때문에 소수로 읽힌다

    def extract_district_records(self) -> pd.DataFrame:
        """Return the 2021 occurrence and arrest counts of each crime type in each district."""
        data = pd.read_csv(DATA_PATH, skiprows=[1])
        data = data[data["기준년"] == 2021]
        data = data[["시군구", "범죄별", "발생(건)", "검거(건)"]].rename(
            columns={"시군구": "district", "범죄별": "crime_type", "발생(건)": "occurrence_count", "검거(건)": "arrest_count"}
        )
        return data.astype({"occurrence_count": int, "arrest_count": int}).reset_index(drop=True)
