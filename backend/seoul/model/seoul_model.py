# data/derived_data/_merge.csv 한 줄(자치구 1곳 + 경찰서 1곳)의 구조.
# CSV의 한글 열 이름은 아래 영어 프로퍼티로 옮겨 쓴다.
#   구명 → district, 인구수 → population, CCTV → cctv_count, 범죄 → crime_count,
#   검거 → arrest_count, 경찰서 → police_station, 위도 → latitude, 경도 → longitude
class SeoulModel:

    def __init__(self):
        self._district: str = ""
        self._population: int = 0
        self._cctv_count: int = 0
        self._crime_count: int = 0
        self._arrest_count: int = 0
        self._police_station: str = ""
        self._latitude: float = 0.0
        self._longitude: float = 0.0

    @property
    def district(self) -> str:
        return self._district

    @district.setter
    def district(self, district: str):
        self._district = district

    @property
    def population(self) -> int:
        return self._population

    @population.setter
    def population(self, population: int):
        self._population = population

    @property
    def cctv_count(self) -> int:
        return self._cctv_count

    @cctv_count.setter
    def cctv_count(self, cctv_count: int):
        self._cctv_count = cctv_count

    @property
    def crime_count(self) -> int:
        return self._crime_count

    @crime_count.setter
    def crime_count(self, crime_count: int):
        self._crime_count = crime_count

    @property
    def arrest_count(self) -> int:
        return self._arrest_count

    @arrest_count.setter
    def arrest_count(self, arrest_count: int):
        self._arrest_count = arrest_count

    @property
    def police_station(self) -> str:
        return self._police_station

    @police_station.setter
    def police_station(self, police_station: str):
        self._police_station = police_station

    @property
    def latitude(self) -> float:
        return self._latitude

    @latitude.setter
    def latitude(self, latitude: float):
        self._latitude = latitude

    @property
    def longitude(self) -> float:
        return self._longitude

    @longitude.setter
    def longitude(self, longitude: float):
        self._longitude = longitude
