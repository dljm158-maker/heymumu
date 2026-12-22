from typing import Literal

from pydantic import BaseModel


# GET /seoul/crime-analysis 응답. 09 지도 영역의 '범죄 상관관계', '유형별 히트맵' 탭이 그대로 그린다.
# 모든 값은 backend/spokes/seoul/data의 원본을 읽어 요청마다 새로 계산한다. (원본 파일은 바꾸지 않는다)


class HeatmapRow(BaseModel):
    district: str
    values: list[float | None]  # crime_types 순서. 발생이 0건이면 검거율을 계산하지 않고 None


class Heatmap(BaseModel):
    heatmap_id: str  # arrest_rate, occurrence_index
    title: str
    description: str
    legend_label: str
    columns: list[str]
    rows: list[HeatmapRow]


class ScatterPoint(BaseModel):
    district: str
    x: float
    y: float


class BandPoint(BaseModel):
    x: float
    low: float
    high: float


class HistogramBin(BaseModel):
    start: float
    end: float
    count: int


class ChartCell(BaseModel):
    kind: Literal["scatter", "histogram"]
    x_label: str
    y_label: str
    points: list[ScatterPoint] = []  # scatter
    correlation: float | None = None  # scatter: 피어슨 상관계수 r
    slope: float | None = None  # scatter: 회귀선 y = slope × x + intercept
    intercept: float | None = None
    band: list[BandPoint] = []  # scatter: 회귀선의 95% 신뢰구간
    bins: list[HistogramBin] = []  # histogram


class CorrelationTab(BaseModel):
    tab_id: str
    title: str
    description: str
    column_count: int  # 한 줄에 놓을 그래프 수
    cells: list[ChartCell]


class CrimeAnalysisResult(BaseModel):
    crime_types: list[str]
    correlation_tabs: list[CorrelationTab]
    heatmaps: list[Heatmap]
