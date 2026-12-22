# persona/adapter/outbound/data_download_adapter.py
# 한국천문연구원(KASI) 음양력 정보 API에서 날짜별 음력·간지(세차·월건·일진)를 받아
# persona/data/lunar_calendar_{시작연도}_{끝연도}.csv로 저장한다.
#
# 단독 실행 (persona 폴더에서):
#   python adapter/outbound/data_download_adapter.py                # 2026년 한 해
#   python adapter/outbound/data_download_adapter.py 1940 2030      # 1940~2030년
import csv
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ElementTree
from pathlib import Path

from dotenv import dotenv_values

SAJU_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = SAJU_DIR / "data"
API_URL = "https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService/getLunCalInfo"
DEFAULT_YEAR = 2026
REQUEST_INTERVAL_SECONDS = 0.2  # API에 너무 빠르게 요청하지 않도록 쉬는 시간

# API 응답 태그 → CSV 열 이름 (영어 snake_case)
FIELD_MAP = {
    "solYear": "sol_year",
    "solMonth": "sol_month",
    "solDay": "sol_day",
    "solWeek": "sol_week",  # 요일 (월·화·…)
    "solLeapyear": "sol_leap_year",  # 양력 윤년 (평·윤)
    "solJd": "sol_julian_day",
    "lunYear": "lun_year",
    "lunMonth": "lun_month",
    "lunDay": "lun_day",
    "lunLeapmonth": "lun_leap_month",  # 음력 윤달 (평·윤)
    "lunNday": "lun_month_days",  # 음력 그 달의 날 수
    "lunSecha": "year_pillar",  # 세차 = 연주 (예: 병오(丙午))
    "lunWolgeon": "month_pillar",  # 월건 = 월주
    "lunIljin": "day_pillar",  # 일진 = 일주
}
CSV_COLUMNS = ["sol_date", *FIELD_MAP.values()]


class DataDownloadService:

    def __init__(self) -> None:
        api_key = dotenv_values(SAJU_DIR / ".env").get("KASI_API_KEY") or ""
        if not api_key:
            raise RuntimeError("saju/.env에 KASI_API_KEY가 없습니다.")
        # 공공데이터포털 키는 '인코딩'(%가 들어 있음)과 '디코딩' 두 가지다. 디코딩 키면 여기서 인코딩한다.
        self._encoded_key = api_key if "%" in api_key else urllib.parse.quote(api_key, safe="")

    def download_years(self, start_year: int, end_year: int) -> Path:
        rows = []
        for year in range(start_year, end_year + 1):
            for month in range(1, 13):
                month_rows = self._fetch_month(year, month)
                rows.extend(month_rows)
                print(f"{year}-{month:02d}: {len(month_rows)}일")
                time.sleep(REQUEST_INTERVAL_SECONDS)

        DATA_DIR.mkdir(exist_ok=True)
        output_path = DATA_DIR / f"lunar_calendar_{start_year}_{end_year}.csv"
        # 엑셀에서 한글·한자가 깨지지 않도록 utf-8-sig로 저장한다.
        with output_path.open("w", encoding="utf-8-sig", newline="") as file:
            writer = csv.DictWriter(file, fieldnames=CSV_COLUMNS)
            writer.writeheader()
            writer.writerows(rows)
        return output_path

    def _fetch_month(self, year: int, month: int) -> list[dict]:
        # 일(solDay)을 빼고 보내면 그 달 전체를 한 번에 돌려준다.
        query = urllib.parse.urlencode(
            {"solYear": f"{year:04d}", "solMonth": f"{month:02d}", "numOfRows": 31}
        )
        url = f"{API_URL}?serviceKey={self._encoded_key}&{query}"
        try:
            with urllib.request.urlopen(url, timeout=20) as response:
                body = response.read()
        except urllib.error.HTTPError as error:
            raise RuntimeError(f"{year}-{month:02d} 요청 실패 (HTTP {error.code})") from error
        except urllib.error.URLError as error:
            raise RuntimeError(f"{year}-{month:02d} API 서버에 연결할 수 없습니다.") from error

        try:
            root = ElementTree.fromstring(body)
        except ElementTree.ParseError as error:
            raise RuntimeError(
                f"{year}-{month:02d} 응답을 읽을 수 없습니다: {body[:200].decode('utf-8', 'replace')}"
            ) from error

        result_code = root.findtext(".//resultCode") or root.findtext(".//returnReasonCode")
        if result_code not in ("00", "0000"):
            message = root.findtext(".//resultMsg") or root.findtext(".//returnAuthMsg") or "알 수 없는 오류"
            raise RuntimeError(f"{year}-{month:02d} API 오류 ({result_code}): {message}")

        rows = []
        for item in root.iter("item"):
            row = {column: (item.findtext(tag) or "").strip() for tag, column in FIELD_MAP.items()}
            row["sol_date"] = f"{row['sol_year']}-{row['sol_month']}-{row['sol_day']}"
            rows.append(row)
        return rows


if __name__ == "__main__":
    years = [int(arg) for arg in sys.argv[1:3]]
    start = years[0] if years else DEFAULT_YEAR
    end = years[1] if len(years) > 1 else start
    try:
        path = DataDownloadService().download_years(start, end)
    except RuntimeError as error:
        print(f"실패: {error}")
        sys.exit(1)
    print(f"저장 완료: {path}")
