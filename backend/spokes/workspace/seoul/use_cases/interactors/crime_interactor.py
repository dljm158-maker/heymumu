from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats

from spokes.workspace.seoul.adapter.inbound.api.v1.schema.crime_analysis_result import (
    BandPoint,
    ChartCell,
    CorrelationTab,
    CrimeAnalysisResult,
    Heatmap,
    HeatmapRow,
    HistogramBin,
    ScatterPoint,
)
from spokes.workspace.seoul.adapter.outbound.repositories.crime_repository import CrimeModel

MERGE_PATH = Path(__file__).resolve().parent.parent.parent / "data" / "derived_data" / "_merge.csv"

CRIME_TYPES = ["강간·강제추행", "강도", "살인", "절도", "폭력"]
PAIR_TYPES = ["강도", "살인", "폭력"]  # '범죄 유형 간 관계'에서 짝지어 볼 유형
BAND_POINT_COUNT = 40


# 2021년 5대 범죄(crime.csv)와 인구·CCTV(_merge.csv)로 09의 상관관계·히트맵 자료를 만든다.
# 요청마다 원본을 새로 읽어 계산하고, 결과를 저장하지 않는다.
class CrimeService:

    def __init__(self):
        pass

    def analyze(self) -> CrimeAnalysisResult:
        records = CrimeModel().extract_district_records()
        occurrence = records.pivot_table(index="district", columns="crime_type", values="occurrence_count", aggfunc="sum")[CRIME_TYPES]
        arrest = records.pivot_table(index="district", columns="crime_type", values="arrest_count", aggfunc="sum")[CRIME_TYPES]
        districts = self._read_district_stats().reindex(occurrence.index)
        if districts.isna().any().any() or len(occurrence) != 25:
            raise ValueError("자치구 범죄·인구·CCTV 자료가 25개 구로 맞지 않습니다.")

        crime_total = occurrence.sum(axis=1)
        arrest_rate_total = arrest.sum(axis=1) / crime_total * 100
        occurrence_index = occurrence / occurrence.max()  # 유형마다 25개 구 최댓값 = 1

        return CrimeAnalysisResult(
            crime_types=CRIME_TYPES,
            correlation_tabs=[
                self._pair_tab(occurrence_index),
                self._two_panel_tab(
                    "population_cctv_occurrence",
                    "인구·CCTV와 발생",
                    [
                        (districts["population"], crime_total, "인구 (2025, 명)", "범죄 발생 (2021, 건)"),
                        (districts["cctv_count"], crime_total, "CCTV 수 (2025, 대)", "범죄 발생 (2021, 건)"),
                    ],
                    "인구와 CCTV 수가 5대 범죄 발생 건수와 함께 움직이는지 봅니다.",
                ),
                self._two_panel_tab(
                    "population_cctv_arrest",
                    "인구·CCTV와 검거율",
                    [
                        (districts["population"], arrest_rate_total, "인구 (2025, 명)", "전체 검거율 (2021, %)"),
                        (districts["cctv_count"], arrest_rate_total, "CCTV 수 (2025, 대)", "전체 검거율 (2021, %)"),
                    ],
                    "인구와 CCTV 수가 5대 범죄 전체 검거율과 관계가 있는지 봅니다.",
                ),
                self._two_panel_tab(
                    "population_adjustment",
                    "인구 보정 전후",
                    [
                        (districts["cctv_count"], crime_total, "CCTV 수 (2025, 대)", "범죄 발생 (보정 전, 건)"),
                        (districts["cctv_count"], crime_total / districts["population"] * 10000, "CCTV 수 (2025, 대)", "인구 1만 명당 범죄 (보정 후, 건)"),
                    ],
                    "범죄 건수를 인구로 나누기 전과 후에 CCTV와의 관계가 어떻게 달라지는지 봅니다.",
                ),
            ],
            heatmaps=[
                self._arrest_rate_heatmap(occurrence, arrest, arrest_rate_total),
                self._occurrence_index_heatmap(occurrence_index),
            ],
        )

    def _read_district_stats(self) -> pd.DataFrame:
        """Population and CCTV count per district. Districts with two police stations appear twice, so keep one row."""
        data = pd.read_csv(MERGE_PATH).drop_duplicates("구명")
        return data.rename(columns={"구명": "district", "인구수": "population", "CCTV": "cctv_count"}).set_index("district")[
            ["population", "cctv_count"]
        ]

    def _scatter_cell(self, x: pd.Series, y: pd.Series, x_label: str, y_label: str) -> ChartCell:
        x_values, y_values = x.to_numpy(dtype=float), y.to_numpy(dtype=float)
        count = len(x_values)
        slope, intercept = np.polyfit(x_values, y_values, 1)
        correlation = float(np.corrcoef(x_values, y_values)[0, 1])
        # 회귀선 평균의 95% 신뢰구간: ŷ ± t × s × √(1/n + (x − x̄)² / Sxx)
        residual = y_values - (slope * x_values + intercept)
        spread = np.sqrt(np.sum(residual**2) / (count - 2))
        x_mean, sxx = x_values.mean(), np.sum((x_values - x_values.mean()) ** 2)
        t_value = stats.t.ppf(0.975, count - 2)
        band = []
        for grid_x in np.linspace(x_values.min(), x_values.max(), BAND_POINT_COUNT):
            center = slope * grid_x + intercept
            margin = t_value * spread * np.sqrt(1 / count + (grid_x - x_mean) ** 2 / sxx)
            band.append(BandPoint(x=float(grid_x), low=float(center - margin), high=float(center + margin)))
        return ChartCell(
            kind="scatter",
            x_label=x_label,
            y_label=y_label,
            points=[ScatterPoint(district=str(name), x=float(x[name]), y=float(y[name])) for name in x.index],
            correlation=round(correlation, 2),
            slope=float(slope),
            intercept=float(intercept),
            band=band,
        )

    def _histogram_cell(self, values: pd.Series, label: str) -> ChartCell:
        counts, edges = np.histogram(values.to_numpy(dtype=float), bins="sturges")  # seaborn pairplot 대각선과 같은 막대 수
        return ChartCell(
            kind="histogram",
            x_label=label,
            y_label="자치구 수",
            bins=[HistogramBin(start=float(edges[i]), end=float(edges[i + 1]), count=int(counts[i])) for i in range(len(counts))],
        )

    def _pair_tab(self, occurrence_index: pd.DataFrame) -> CorrelationTab:
        cells = []
        for row_type in PAIR_TYPES:
            for column_type in PAIR_TYPES:
                if row_type == column_type:
                    cells.append(self._histogram_cell(occurrence_index[row_type], row_type))
                else:
                    cells.append(self._scatter_cell(occurrence_index[column_type], occurrence_index[row_type], column_type, row_type))
        strongest = max((cell for cell in cells if cell.kind == "scatter"), key=lambda cell: abs(cell.correlation or 0))
        return CorrelationTab(
            tab_id="crime_types",
            title="범죄 유형 간 관계",
            description=(
                f"{'·'.join(PAIR_TYPES)}의 발생 지수를 비교합니다. 대각선은 구별 지수의 분포이고 나머지는 두 유형의 관계입니다. "
                f"{strongest.y_label}와 {strongest.x_label}의 상관계수는 {strongest.correlation:+.2f}입니다."
            ),
            column_count=len(PAIR_TYPES),
            cells=cells,
        )

    def _two_panel_tab(self, tab_id: str, title: str, pairs: list[tuple[pd.Series, pd.Series, str, str]], lead: str) -> CorrelationTab:
        cells = [self._scatter_cell(x, y, x_label, y_label) for x, y, x_label, y_label in pairs]
        summary = " ".join(f"{cell.x_label.split(' (')[0]}–{cell.y_label.split(' (')[0]} r = {cell.correlation:+.2f}." for cell in cells)
        return CorrelationTab(tab_id=tab_id, title=title, description=f"{lead} {summary}", column_count=2, cells=cells)

    def _arrest_rate_heatmap(self, occurrence: pd.DataFrame, arrest: pd.DataFrame, total_rate: pd.Series) -> Heatmap:
        rate = (arrest / occurrence.replace(0, np.nan) * 100).round(1)  # 발생 0건은 계산하지 않는다
        over_count = int((rate > 100).sum().sum())
        rows = [
            HeatmapRow(district=str(name), values=[None if pd.isna(value) else float(value) for value in rate.loc[name]])
            for name in total_rate.sort_values(ascending=False).index
        ]
        return Heatmap(
            heatmap_id="arrest_rate",
            title="유형별 검거율",
            description=(
                f"전체 검거율 순으로 정렬했습니다. 단위는 %이며 색상은 100%에서 가장 밝아집니다. "
                f"100%를 넘는 {over_count}개 셀도 수치는 그대로 표시합니다."
            ),
            legend_label="검거율 (%)",
            columns=CRIME_TYPES,
            rows=rows,
        )

    def _occurrence_index_heatmap(self, occurrence_index: pd.DataFrame) -> Heatmap:
        index = (occurrence_index * 100).round(1)
        rows = [
            HeatmapRow(district=str(name), values=[float(value) for value in index.loc[name]])
            for name in index.mean(axis=1).sort_values(ascending=False).index
        ]
        return Heatmap(
            heatmap_id="occurrence_index",
            title="유형별 발생 지수",
            description="범죄 유형마다 25개 구 중 가장 많은 구를 100으로 맞췄습니다. 다섯 유형의 지수 평균이 높은 순으로 정렬했습니다.",
            legend_label="발생 지수",
            columns=CRIME_TYPES,
            rows=rows,
        )
