import os

import httpx
import pandas as pd

GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"

# 서울 경찰서 31곳의 관서명. crime.csv에는 구 이름만 있고 관서명이 없어 직접 적는다.
STATION_NAMES = [
    "중부서", "종로서", "남대문서", "서대문서", "혜화서", "용산서", "성북서", "동대문서",
    "마포서", "영등포서", "성동서", "동작서", "광진서", "서부서", "강북서", "금천서",
    "중랑서", "강남서", "관악서", "강서서", "강동서", "종암서", "구로서", "서초서",
    "양천서", "송파서", "노원서", "방배서", "은평서", "도봉서", "수서서",
]

# 이름으로 검색하면 같은 이름의 버스 정류장이 나오는 경찰서는 도로명주소로 검색한다.
STATION_ADDRESSES = {
    "강북서": "서울특별시 강북구 오패산로 406",
    "노원서": "서울특별시 노원구 노원로 283",
}


class GmapService:
    def __init__(self):
        pass

    def extract_police_station(self) -> pd.DataFrame:
        """Return the address, coordinates and district of each Seoul police station."""
        api_key = os.getenv("GOOGLE_MAP_API_KEY", "").strip()
        if not api_key:
            raise RuntimeError("환경 변수 GOOGLE_MAP_API_KEY가 설정되지 않았습니다.")

        stations = []
        with httpx.Client(timeout=10) as client:
            for name in STATION_NAMES:
                station_name = "서울" + name[:-1] + "경찰서" # 강남서 -> 서울강남경찰서
                result = self._geocode(client, STATION_ADDRESSES.get(name, station_name), api_key)
                address = result["formatted_address"]
                location = result["geometry"]["location"]
                district = next((word for word in address.split() if word.endswith("구")), None)
                if district is None:
                    raise RuntimeError(f"{station_name} 주소에서 자치구를 찾을 수 없습니다: {address}")
                stations.append({
                    "관서명": station_name,
                    "주소": address,
                    "위도": location["lat"],
                    "경도": location["lng"],
                    "자치구": district,
                })
        return pd.DataFrame(stations)

    @staticmethod
    def _geocode(client: httpx.Client, query: str, api_key: str) -> dict:
        """Return the first Google Geocoding result for the query."""
        try:
            response = client.get(GEOCODE_URL, params={"address": query, "language": "ko", "key": api_key})
            payload = response.json()
        except (httpx.HTTPError, ValueError):
            raise RuntimeError("Google 지도 서버에 연결할 수 없습니다.") from None # 원본 오류의 URL에 API 키가 들어 있다
        if payload.get("status") != "OK":
            raise RuntimeError(f"{query} 검색 실패: {payload.get('status')} {payload.get('error_message', '')}".strip())
        return payload["results"][0]


if __name__ == "__main__": # 터미널에서 좌표를 확인할 때 (python -m spokes.workspace.seoul.use_cases.interactors.gmap_interactor)
    from pathlib import Path

    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parents[5] / ".env") # backend/.env
    stations = GmapService().extract_police_station()
    pd.set_option("display.unicode.east_asian_width", True) # 한글 폭에 맞춰 열을 정렬한다
    print(stations[["관서명", "위도", "경도", "자치구"]].to_string())
    print(f"총 {len(stations)}곳")
