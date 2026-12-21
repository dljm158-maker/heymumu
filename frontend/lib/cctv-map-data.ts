import { readFileSync } from "node:fs";
import path from "node:path";

// backend/spokes/seoul/data/derived_data/_seoul_map.html(folium 지도)을 SVG로 그리기 위한 값을 만든다.
// 서버에서만 실행된다(파일을 읽는다).
// 원본: backend/spokes/seoul/data/geo_data/seoul.json, backend/spokes/seoul/data/derived_data/_merge.csv 를 frontend/data로 복사한 파일

const DATA_DIR = path.join(process.cwd(), "data");
const PLOT_WIDTH = 520;
// 휴대폰에서는 글자를 키워 보여 주므로(cctv-district-map.tsx) 여백을 넉넉히 둔다.
const MARGIN = { top: 24, right: 24, bottom: 64, left: 84 };
// folium 지도와 같은 5분위 색 (낮음 → 높음)
const QUINTILE_COLORS = ["#fee5d9", "#fcae91", "#fb6a4a", "#de2d26", "#a50f15"];

export type MetricKey = "crime_count" | "crime_rate" | "arrest_count" | "cctv_count" | "population";

// folium 지도의 층 선택 순서·이름과 같다.
// shortLabel: 지도 오른쪽 패널에 쓰는 짧은 이름
const METRICS: MapMetric[] = [
  { key: "crime_count", label: "범죄 건수 (2021)", shortLabel: "범죄 건수 (2021)", unit: "건", digits: 0 },
  { key: "crime_rate", label: "인구 1만 명당 범죄 (2021 범죄 ÷ 2025 인구)", shortLabel: "인구 1만 명당 범죄", unit: "건", digits: 1 },
  { key: "arrest_count", label: "검거 건수 (2021)", shortLabel: "검거 건수 (2021)", unit: "건", digits: 0 },
  { key: "cctv_count", label: "CCTV 수 (2025)", shortLabel: "CCTV 수 (2025)", unit: "대", digits: 0 },
  { key: "population", label: "인구 (2025)", shortLabel: "인구 (2025)", unit: "명", digits: 0 },
];

type Position = [number, number];
type DistrictFeature = {
  properties: { name: string };
  geometry: { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };
};

export type MapMetric = { key: MetricKey; label: string; shortLabel: string; unit: string; digits: number };
export type MapDistrict = {
  name: string;
  path: string;
  values: Record<MetricKey, number>;
  colors: Record<MetricKey, string>;
};
export type MapPoliceStation = { name: string; x: number; y: number };
export type MapTick = { position: number; label: string };
export type CctvMapData = {
  width: number;
  height: number;
  plot: { left: number; top: number; right: number; bottom: number };
  metrics: MapMetric[];
  districts: MapDistrict[];
  policeStations: MapPoliceStation[];
  quintileColors: string[];
  // 지표별 25개 구 중 최댓값 (패널 막대 길이 = 구의 값 ÷ 최댓값)
  metricMax: Record<MetricKey, number>;
  lonTicks: MapTick[];
  latTicks: MapTick[];
};

type StatsRow = { district: string; population: number; cctv: number; crime: number; arrest: number; station: string; lat: number; lon: number };

// "구명,인구수,CCTV,범죄,검거,경찰서,위도,경도" 형식. 경찰서가 둘인 구는 두 줄이다.
function readStatsRows(): StatsRow[] {
  const text = readFileSync(path.join(DATA_DIR, "seoul-district-stats.csv"), "utf-8").replace(/^﻿/, "");
  return text
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const [district, population, cctv, crime, arrest, station, lat, lon] = line.split(",");
      return {
        district: district.trim(),
        population: Number(population),
        cctv: Number(cctv),
        crime: Number(crime),
        arrest: Number(arrest),
        station: station.trim(),
        lat: Number(lat),
        lon: Number(lon),
      };
    });
}

// 값 순위로 25개 구를 5개씩 나눠 색을 정한다. (folium 지도의 색과 모두 같은지 확인함)
function quintileColors(values: Map<string, number>): Map<string, string> {
  const ranked = [...values.entries()].sort((a, b) => a[1] - b[1]);
  return new Map(
    ranked.map(([name], index) => [name, QUINTILE_COLORS[Math.floor((index * QUINTILE_COLORS.length) / ranked.length)]]),
  );
}

function tickValues(min: number, max: number, step: number): number[] {
  const values: number[] = [];
  for (let value = Math.ceil(min / step) * step; value <= max + 1e-9; value += step) {
    values.push(Number(value.toFixed(2)));
  }
  return values;
}

export function getCctvMapData(): CctvMapData {
  const geo = JSON.parse(readFileSync(path.join(DATA_DIR, "seoul-districts.json"), "utf-8")) as {
    features: DistrictFeature[];
  };
  const rows = readStatsRows();

  const valuesByDistrict = new Map<string, Record<MetricKey, number>>();
  for (const row of rows) {
    // 경찰서가 2곳인 구는 같은 값이 두 줄 있으므로 처음 한 줄만 쓴다. (더하지 않는다)
    if (valuesByDistrict.has(row.district)) continue;
    valuesByDistrict.set(row.district, {
      crime_count: row.crime,
      crime_rate: Math.round((row.crime / row.population) * 10000 * 10) / 10,
      arrest_count: row.arrest,
      cctv_count: row.cctv,
      population: row.population,
    });
  }
  const colorsByMetric = new Map(
    METRICS.map((metric) => [
      metric.key,
      quintileColors(new Map([...valuesByDistrict].map(([name, values]) => [name, values[metric.key]]))),
    ]),
  );

  const ringsOf = (feature: DistrictFeature): Position[][] =>
    feature.geometry.type === "Polygon" ? feature.geometry.coordinates : feature.geometry.coordinates.flat();
  const points = geo.features.flatMap((feature) => ringsOf(feature).flat());
  const minLon = Math.min(...points.map(([lon]) => lon));
  const maxLon = Math.max(...points.map(([lon]) => lon));
  const minLat = Math.min(...points.map(([, lat]) => lat));
  const maxLat = Math.max(...points.map(([, lat]) => lat));

  // 위도에 따라 경도 1도의 실제 길이가 줄어드는 것을 반영한다.
  const lonScale = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const scale = PLOT_WIDTH / ((maxLon - minLon) * lonScale);
  const plotHeight = (maxLat - minLat) * scale;
  const toX = (lon: number) => MARGIN.left + (lon - minLon) * lonScale * scale;
  const toY = (lat: number) => MARGIN.top + (maxLat - lat) * scale;

  const districts = geo.features.map((feature) => {
    const name = feature.properties.name;
    const values = valuesByDistrict.get(name);
    if (!values) throw new Error(`seoul-district-stats.csv에 ${name} 값이 없습니다.`);
    const colors = Object.fromEntries(
      METRICS.map((metric) => [metric.key, colorsByMetric.get(metric.key)?.get(name) ?? QUINTILE_COLORS[0]]),
    ) as Record<MetricKey, string>;
    const pathText = ringsOf(feature)
      .map((ring) => `M${ring.map(([lon, lat]) => `${toX(lon).toFixed(1)},${toY(lat).toFixed(1)}`).join("L")}Z`)
      .join("");
    return { name, path: pathText, values, colors };
  });

  return {
    width: MARGIN.left + PLOT_WIDTH + MARGIN.right,
    height: MARGIN.top + plotHeight + MARGIN.bottom,
    plot: { left: MARGIN.left, top: MARGIN.top, right: MARGIN.left + PLOT_WIDTH, bottom: MARGIN.top + plotHeight },
    metrics: METRICS,
    districts,
    policeStations: rows.map((row) => ({ name: row.station, x: toX(row.lon), y: toY(row.lat) })),
    quintileColors: QUINTILE_COLORS,
    metricMax: Object.fromEntries(
      METRICS.map((metric) => [metric.key, Math.max(...[...valuesByDistrict.values()].map((values) => values[metric.key]))]),
    ) as Record<MetricKey, number>,
    lonTicks: tickValues(minLon, maxLon, 0.1).map((lon) => ({ position: toX(lon), label: lon.toFixed(1) })),
    latTicks: tickValues(minLat, maxLat, 0.05).map((lat) => ({ position: toY(lat), label: lat.toFixed(2) })),
  };
}
