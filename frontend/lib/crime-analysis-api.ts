import { apiUrl } from "@/lib/api";

// GET /seoul/crime-analysis 응답 모양 (backend/spokes/seoul/model/crime_analysis_result.py와 키가 같다)
export type HeatmapRow = { district: string; values: (number | null)[] };

export type Heatmap = {
  heatmap_id: string;
  title: string;
  description: string;
  legend_label: string;
  columns: string[];
  rows: HeatmapRow[];
};

export type ScatterPoint = { district: string; x: number; y: number };
export type BandPoint = { x: number; low: number; high: number };
export type HistogramBin = { start: number; end: number; count: number };

export type ChartCell = {
  kind: "scatter" | "histogram";
  x_label: string;
  y_label: string;
  points: ScatterPoint[];
  correlation: number | null;
  slope: number | null;
  intercept: number | null;
  band: BandPoint[];
  bins: HistogramBin[];
};

export type CorrelationTab = {
  tab_id: string;
  title: string;
  description: string;
  column_count: number;
  cells: ChartCell[];
};

export type CrimeAnalysisResult = {
  crime_types: string[];
  correlation_tabs: CorrelationTab[];
  heatmaps: Heatmap[];
};

export type CrimeAnalysisStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; data: CrimeAnalysisResult }
  | { kind: "failed" };

function isCrimeAnalysisResult(value: unknown): value is CrimeAnalysisResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "correlation_tabs" in value &&
    Array.isArray(value.correlation_tabs) &&
    "heatmaps" in value &&
    Array.isArray(value.heatmaps)
  );
}

// 백엔드가 계산한 상관관계·히트맵 자료를 받는다. 실패 응답을 성공으로 바꾸지 않는다.
export async function fetchCrimeAnalysis(): Promise<CrimeAnalysisStatus> {
  try {
    const response = await fetch(apiUrl("/seoul/crime-analysis"));
    const body: unknown = await response.json();
    return response.ok && isCrimeAnalysisResult(body) ? { kind: "ready", data: body } : { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

// 큰 화면 페이지(/cctv/analysis?view=...) 주소
export function analysisViewHref(viewId: string): string {
  return `/cctv/analysis?view=${encodeURIComponent(viewId)}`;
}
