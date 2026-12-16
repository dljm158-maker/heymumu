from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CCTV_XLSX_PATH = DATA_DIR / "cctv_seoul.xlsx"
CRIME_CSV_PATH = DATA_DIR / "5criminal.csv"


# 데이터를 읽고 계산·가공한다.
class CctvService:

    def __init__(self):
        pass

    def read_cctv(self) -> pd.DataFrame:
        # 서울시 자치구별 CCTV 대수. 위의 제목·단위 2줄은 건너뛰고 3번째 줄을 열 이름으로 쓴다.
        cctv = pd.read_excel(CCTV_XLSX_PATH, header=2)
        # 왼쪽의 빈 열과, '구분'이 비어 있는 맨 아래 ※ 설명 줄을 뺀다.
        cctv = cctv.dropna(axis="columns", how="all").dropna(subset=["구분"])
        # 빈칸 때문에 실수(935.0)로 읽힌 열을 정수(935)로 되돌린다.
        return cctv.convert_dtypes()

    def read_crime(self) -> pd.DataFrame:
        # 5대 범죄의 장소별 발생 건수. 열 이름이 3줄이라 장소 이름이 있는 3번째 줄을 쓴다.
        # 파일에 "-"로 적힌 칸은 빈 값으로 읽는다.
        crime = pd.read_csv(CRIME_CSV_PATH, header=2, encoding="utf-8-sig", na_values="-")
        return crime.convert_dtypes()


if __name__ == "__main__":
    service = CctvService()
    print(service.read_cctv())
    print(service.read_crime())
