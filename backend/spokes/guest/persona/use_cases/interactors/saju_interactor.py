import csv
import math
from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path

from adapter.inbound.api.v1.schema.saju_schema import LunarDate, Pillar, PillarCharacter, SajuResult, SolarTermNotice

CALENDAR_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "lunar_calendar_1970_2026.csv"
KST = timezone(timedelta(hours=9))

STEMS = [
    ("갑", "甲", "wood"), ("을", "乙", "wood"), ("병", "丙", "fire"), ("정", "丁", "fire"), ("무", "戊", "earth"),
    ("기", "己", "earth"), ("경", "庚", "metal"), ("신", "辛", "metal"), ("임", "壬", "water"), ("계", "癸", "water"),
]
BRANCHES = [
    ("자", "子", "water"), ("축", "丑", "earth"), ("인", "寅", "wood"), ("묘", "卯", "wood"), ("진", "辰", "earth"), ("사", "巳", "fire"),
    ("오", "午", "fire"), ("미", "未", "earth"), ("신", "申", "metal"), ("유", "酉", "metal"), ("술", "戌", "earth"), ("해", "亥", "water"),
]
# 달이 바뀌는 절기. 입춘(태양 황경 315도)부터 30도마다 하나씩이다.
MONTH_TERMS = ["입춘", "경칩", "청명", "입하", "망종", "소서", "입추", "백로", "한로", "입동", "대설", "소한"]
FIRST_TERM_LONGITUDE = 315


class DateOutOfRangeError(Exception):
    """만세력 자료에 없는 날짜"""


@lru_cache(maxsize=1)
def _load_calendar() -> dict[str, dict[str, str]]:
    with CALENDAR_PATH.open(encoding="utf-8-sig", newline="") as file:
        return {row["sol_date"]: row for row in csv.DictReader(file)}


# 생년월일(양력)로 연주·월주·일주를 구한다.
# - 일주와 음력 날짜: 한국천문연구원 만세력 자료
# - 연주와 월주: 자료의 값은 음력 설·음력 초하루 기준이라 쓰지 않고, 사주 방식대로 절기 기준으로 계산한다.
class SajuService:

    def __init__(self):
        pass

    def get_pillars(self, birth_date: date) -> SajuResult:
        row = _load_calendar().get(birth_date.isoformat())
        if row is None:
            raise DateOutOfRangeError()

        # 태어난 시각을 모르므로 절기가 드는 날은 하루 전체를 바뀐 뒤로 보고, 바뀌기 전 값은 따로 알려 준다.
        start = datetime(birth_date.year, birth_date.month, birth_date.day, tzinfo=KST)
        end = start + timedelta(days=1) - timedelta(seconds=1)
        year_pillar, month_pillar = self._year_and_month(end)
        notice = None
        if self._term_index(start) != self._term_index(end):
            previous_year, previous_month = self._year_and_month(start)
            notice = SolarTermNotice(
                term_name=MONTH_TERMS[self._term_index(end)],
                changes_at=self._find_change(start, end).strftime("%H:%M"),
                previous_year_pillar=previous_year,
                previous_month_pillar=previous_month,
            )

        return SajuResult(
            birth_date=birth_date,
            lunar_date=LunarDate(
                year=int(row["lun_year"]),
                month=int(row["lun_month"]),
                day=int(row["lun_day"]),
                is_leap_month=row["lun_leap_month"] == "윤",
            ),
            year_pillar=year_pillar,
            month_pillar=month_pillar,
            day_pillar=self._parse_pillar(row["day_pillar"]),
            solar_term_notice=notice,
        )

    def _year_and_month(self, moment: datetime) -> tuple[Pillar, Pillar]:
        term = self._term_index(moment)
        # 1~2월인데 아직 입춘 전(대설·소한 구간)이면 지난해에 속한다.
        saju_year = moment.year - 1 if moment.month <= 2 and term >= 10 else moment.year
        year_stem = (saju_year - 4) % 10
        # 인월(입춘~경칩)의 천간은 그해 천간으로 정해지고, 다음 달부터 한 칸씩 나아간다.
        month_stem = (year_stem % 5 * 2 + 2 + term) % 10
        return self._pillar(year_stem, (saju_year - 4) % 12), self._pillar(month_stem, (term + 2) % 12)

    def _term_index(self, moment: datetime) -> int:
        return int((self._sun_longitude(moment) - FIRST_TERM_LONGITUDE) % 360 // 30)

    def _find_change(self, start: datetime, end: datetime) -> datetime:
        before = self._term_index(start)
        while end - start > timedelta(seconds=30):
            middle = start + (end - start) / 2
            if self._term_index(middle) == before:
                start = middle
            else:
                end = middle
        return end

    def _sun_longitude(self, moment: datetime) -> float:
        """Apparent solar longitude in degrees (Meeus, low accuracy: about 0.01 degree = 15 minutes)."""
        days = (moment - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).total_seconds() / 86400
        t = days / 36525
        mean_longitude = 280.46646 + 36000.76983 * t + 0.0003032 * t * t
        anomaly = math.radians(357.52911 + 35999.05029 * t - 0.0001537 * t * t)
        center = (
            (1.914602 - 0.004817 * t - 0.000014 * t * t) * math.sin(anomaly)
            + (0.019993 - 0.000101 * t) * math.sin(2 * anomaly)
            + 0.000289 * math.sin(3 * anomaly)
        )
        node = math.radians(125.04 - 1934.136 * t)
        return (mean_longitude + center - 0.00569 - 0.00478 * math.sin(node)) % 360

    def _parse_pillar(self, text: str) -> Pillar:
        # 자료 형식: 신사(辛巳). '신'은 천간(辛)과 지지(申)에 모두 있어 한자로 찾는다.
        stem, branch = text[text.index("(") + 1 : text.index(")")]
        return self._pillar(
            next(index for index, item in enumerate(STEMS) if item[1] == stem),
            next(index for index, item in enumerate(BRANCHES) if item[1] == branch),
        )

    def _pillar(self, stem: int, branch: int) -> Pillar:
        return Pillar(stem=self._character(STEMS[stem]), branch=self._character(BRANCHES[branch]))

    def _character(self, item: tuple[str, str, str]) -> PillarCharacter:
        return PillarCharacter(korean=item[0], hanja=item[1], element=item[2])
