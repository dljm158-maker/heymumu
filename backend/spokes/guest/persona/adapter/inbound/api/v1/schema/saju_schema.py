from datetime import date
from typing import Literal

from pydantic import BaseModel

Element = Literal["wood", "fire", "earth", "metal", "water"]


# POST /saju/pillars 요청 (프론트 lib/saju-api.ts와 같은 키)
class SajuRequest(BaseModel):
    birth_date: date  # 양력


# 천간 또는 지지 한 글자
class PillarCharacter(BaseModel):
    korean: str
    hanja: str
    element: Element


class Pillar(BaseModel):
    stem: PillarCharacter
    branch: PillarCharacter


class LunarDate(BaseModel):
    year: int
    month: int
    day: int
    is_leap_month: bool


# 태어난 날에 절기가 바뀌면, 그 시각 전에 태어난 사람은 연주·월주가 다르다.
class SolarTermNotice(BaseModel):
    term_name: str
    changes_at: str  # HH:MM (한국 시간, 어림값)
    previous_year_pillar: Pillar
    previous_month_pillar: Pillar


# POST /saju/pillars 응답
class SajuResult(BaseModel):
    birth_date: date
    lunar_date: LunarDate
    year_pillar: Pillar
    month_pillar: Pillar
    day_pillar: Pillar
    solar_term_notice: SolarTermNotice | None
