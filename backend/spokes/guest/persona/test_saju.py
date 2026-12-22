import csv
from datetime import date

import pytest
from fastapi.testclient import TestClient

from main import app
from use_cases.interactors.saju_interactor import CALENDAR_PATH, SajuService

client = TestClient(app)


def text(pillar):
    return pillar["stem"]["korean"] + pillar["branch"]["korean"]


def pillars(birth_date):
    response = client.post("/saju/pillars", json={"birth_date": birth_date})
    assert response.status_code == 200
    return response.json()


@pytest.mark.parametrize(
    ("birth_date", "expected"),
    [
        ("2000-01-01", ("기묘", "병자", "무오")),  # 입춘 전이라 지난해(기묘)
        ("2024-02-10", ("갑진", "병인", "갑진")),
        ("1988-09-17", ("무진", "신유", "을해")),
        ("2026-12-31", ("병오", "경자", "기묘")),
    ],
)
def test_known_dates(birth_date, expected):
    body = pillars(birth_date)
    assert (text(body["year_pillar"]), text(body["month_pillar"]), text(body["day_pillar"])) == expected
    assert body["solar_term_notice"] is None


# 알려진 입춘 시각과 20분 안에서 맞아야 한다.
@pytest.mark.parametrize(
    ("birth_date", "minutes", "before", "after"),
    [("2000-02-04", 21 * 60 + 40, "기묘", "경진"), ("2024-02-04", 17 * 60 + 27, "계묘", "갑진"), ("2026-02-04", 5 * 60 + 2, "을사", "병오")],
)
def test_new_year_starts_at_ipchun(birth_date, minutes, before, after):
    body = pillars(birth_date)
    notice = body["solar_term_notice"]
    hour, minute = map(int, notice["changes_at"].split(":"))
    assert notice["term_name"] == "입춘"
    assert abs(hour * 60 + minute - minutes) <= 20
    assert (text(notice["previous_year_pillar"]), text(body["year_pillar"])) == (before, after)


def test_every_day_in_calendar_moves_in_order():
    service = SajuService()
    order = [stem + branch for stem, branch in zip("갑을병정무기경신임계" * 6, "자축인묘진사오미신유술해" * 5)]
    with CALENDAR_PATH.open(encoding="utf-8-sig", newline="") as file:
        dates = [row["sol_date"] for row in csv.DictReader(file)]
    previous = None
    notices = 0
    for value in dates:
        result = service.get_pillars(date.fromisoformat(value)).model_dump()
        month, day = order.index(text(result["month_pillar"])), order.index(text(result["day_pillar"]))
        changed = result["solar_term_notice"] is not None
        notices += changed
        if previous is not None:
            assert (day - previous[1]) % 60 == 1, value
            assert (month - previous[0]) % 60 == (1 if changed else 0), value
        # 자료와 별개로 율리우스일로 계산한 일주와도 같아야 한다. (ordinal + 1721425 = 율리우스일)
        assert day == (date.fromisoformat(value).toordinal() + 1721425 + 49) % 60, value
        previous = (month, day)
    assert notices == 57 * 12


@pytest.mark.parametrize("birth_date", ["1969-12-31", "2027-01-01", "2024-02-30", ""])
def test_rejects_invalid_dates(birth_date):
    assert client.post("/saju/pillars", json={"birth_date": birth_date}).status_code == 422
