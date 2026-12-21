"use client";

import { useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import type { CctvMapData, MapDistrict, MapMetric, MapPoliceStation, MetricKey } from "@/lib/cctv-map-data";
import type { AllocationResult } from "@/lib/cctv-allocation-api";
import { CctvWeightForm } from "@/components/cctv/cctv-weight-form";

// flip: 마우스가 오른쪽에 있으면 안내 상자를 왼쪽에 띄워 화면 밖으로 나가지 않게 한다.
// compact: 지도가 좁으면(휴대폰) 안내 상자를 지도 너비에 맞춰 펼친다.
type Position = { x: number; y: number; flip: boolean; compact: boolean };
type HoverState =
  | ({ kind: "district"; district: MapDistrict } & Position)
  | ({ kind: "station"; station: MapPoliceStation } & Position)
  | null;

const INITIAL_DISTRICT = "강남구";

// 신규 배분 대수 색 (적음 → 많음). 자치구별 최대 대비 비율을 5칸으로 나눠 칠한다.
const ALLOCATION_COLORS = ["#e5f5ef", "#b7dfc9", "#7cc3a2", "#3f9a78", "#1f6f5c"];

// 지도 색 기준: 지표 5개 또는 신규 배분 결과
type ViewKey = MetricKey | "allocation";

// 지도는 화면 너비에 맞춰 줄어들므로, 휴대폰에서는 SVG 안 글자를 키워 읽을 수 있게 한다.
const axisTextClass = "fill-[#444] text-[11px] max-[480px]:text-[22px]";
const titleTextClass = "fill-[#222] text-[12px] font-bold max-[480px]:text-[22px]";

function formatValue(metric: MapMetric, value: number): string {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: metric.digits, minimumFractionDigits: metric.digits })}${metric.unit}`;
}

// backend/spokes/seoul/data/derived_data/_seoul_map.html(folium 지도)을 옮긴 SVG 지도.
// 지표 5개 중 하나를 골라 5분위 색으로 칠하고, 경찰서 위치를 켜고 끌 수 있다.
// 오른쪽 패널에는 보고 있는 구의 값 5개와 막대(25개 구 중 최댓값 대비)를 보여 준다.
// href가 있으면 지도를 누를 때 그 주소를 새 탭에서 연다.
// allocation이 있으면 '신규 배분' 기준이 추가되고, 처음에는 그 기준으로 칠한다.
export function CctvDistrictMap({
  data,
  href,
  allocation,
}: {
  data: CctvMapData;
  href?: string;
  allocation?: AllocationResult;
}) {
  const [metricKey, setMetricKey] = useState<ViewKey>(allocation ? "allocation" : "cctv_count");
  const [showStations, setShowStations] = useState(true);
  const [hover, setHover] = useState<HoverState>(null);
  // 패널에 보여 줄 구. 처음에는 강남구, 마우스가 지도를 벗어나도 마지막으로 본 구를 유지한다.
  const [selectedName, setSelectedName] = useState(INITIAL_DISTRICT);
  // 마지막으로 누른 방식(mouse, touch, pen). 휴대폰에서 누르면 새 탭을 열지 않고 구만 바꾼다.
  const pointerTypeRef = useRef("mouse");
  const { plot } = data;
  const selectedDistrict =
    data.districts.find((district) => district.name === selectedName) ?? data.districts[0];
  const newCctvByDistrict = new Map(allocation?.districts.map((item) => [item.district, item.new_cctv]) ?? []);
  const allocationMax = allocation?.maximum_per_district ?? 0;

  function allocationRatio(district: MapDistrict): number {
    const newCctv = newCctvByDistrict.get(district.name) ?? 0;
    return allocationMax > 0 ? Math.min(1, newCctv / allocationMax) : 0;
  }

  function fillColor(district: MapDistrict): string {
    if (metricKey !== "allocation") return district.colors[metricKey];
    const index = Math.min(ALLOCATION_COLORS.length - 1, Math.floor(allocationRatio(district) * ALLOCATION_COLORS.length));
    return ALLOCATION_COLORS[index];
  }

  function handleDistrictClick(event: MouseEvent<SVGPathElement>, district: MapDistrict) {
    setSelectedName(district.name);
    if (pointerTypeRef.current !== "mouse") event.preventDefault();
  }

  function pointerPosition(event: PointerEvent<SVGElement>): Position | null {
    const box = event.currentTarget.ownerSVGElement?.closest("[data-map-box]")?.getBoundingClientRect();
    if (!box) return null;
    const x = event.clientX - box.left;
    return { x, y: event.clientY - box.top, flip: x > box.width * 0.55, compact: box.width < 480 };
  }

  const svg = (
    <svg
      aria-label="서울 25개 자치구 지표 지도"
      className="block h-auto w-full"
      role="img"
      viewBox={`0 0 ${data.width} ${data.height}`}
    >
      <rect fill="#f4f6fa" height={plot.bottom - plot.top} width={plot.right - plot.left} x={plot.left} y={plot.top} />

      {data.districts.map((district) => (
        <path
          className="cursor-pointer"
          d={district.path}
          fill={fillColor(district)}
          fillOpacity={0.85}
          key={district.name}
          onClick={(event) => handleDistrictClick(event, district)}
          onPointerDown={(event) => {
            pointerTypeRef.current = event.pointerType;
          }}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse") setSelectedName(district.name);
            const position = pointerPosition(event);
            if (position) setHover({ kind: "district", district, ...position });
          }}
          stroke="#ffffff"
          strokeWidth={2}
        >
          <title>{district.name}</title>
        </path>
      ))}

      {/* 패널에 보여 주는 구를 검은 테두리로 표시한다 */}
      {selectedDistrict && (
        <path
          aria-hidden="true"
          d={selectedDistrict.path}
          fill="none"
          pointerEvents="none"
          stroke="#000000"
          strokeWidth={3}
        />
      )}

      {showStations &&
        data.policeStations.map((station) => (
          <circle
            cx={station.x}
            cy={station.y}
            fill="#3b0000"
            fillOpacity={0.35}
            key={station.name}
            onPointerLeave={() => setHover(null)}
            onPointerMove={(event) => {
              const position = pointerPosition(event);
              if (position) setHover({ kind: "station", station, ...position });
            }}
            r={5}
          >
            <title>{station.name}</title>
          </circle>
        ))}

      {/* x축(경도)과 y축(위도) */}
      <g aria-hidden="true">
        <line stroke="#888" x1={plot.left} x2={plot.right} y1={plot.bottom} y2={plot.bottom} />
        <line stroke="#888" x1={plot.left} x2={plot.left} y1={plot.top} y2={plot.bottom} />
        {data.lonTicks.map((tick) => (
          <g key={tick.label}>
            <line stroke="#888" x1={tick.position} x2={tick.position} y1={plot.bottom} y2={plot.bottom + 5} />
            <text className={axisTextClass} textAnchor="middle" x={tick.position} y={plot.bottom + 26}>
              {tick.label}
            </text>
          </g>
        ))}
        {data.latTicks.map((tick) => (
          <g key={tick.label}>
            <line stroke="#888" x1={plot.left - 5} x2={plot.left} y1={tick.position} y2={tick.position} />
            <text className={axisTextClass} dominantBaseline="middle" textAnchor="end" x={plot.left - 8} y={tick.position}>
              {tick.label}
            </text>
          </g>
        ))}
        <text className={titleTextClass} textAnchor="middle" x={(plot.left + plot.right) / 2} y={plot.bottom + 56}>
          경도
        </text>
        <text
          className={titleTextClass}
          textAnchor="middle"
          transform={`translate(18 ${(plot.top + plot.bottom) / 2}) rotate(-90)`}
        >
          위도
        </text>
      </g>
    </svg>
  );

  return (
    <div className="relative rounded-xl bg-white p-2 text-[#242424] sm:p-3">
      {/* 넓으면 지도 | 오른쪽 막대, 좁으면(휴대폰) 지도 아래에 막대 */}
      <div className="@container">
        <div className="grid gap-3 @[600px]:grid-cols-[minmax(0,1fr)_210px]">
          <div className="min-w-0">
            <div className="relative" data-map-box>
              {href ? (
                <a
                  aria-label="지도를 새 탭에서 크게 보기"
                  className="block rounded-lg focus-visible:outline-3 focus-visible:outline-[#6cb6ff]"
                  href={href}
                  rel="noopener noreferrer"
                  target="_blank"
                  title="눌러서 새 탭에서 크게 보기"
                >
                  {svg}
                </a>
              ) : (
                svg
              )}
              {hover && (
                <div
                  className={`pointer-events-none absolute z-10 rounded-md bg-[#111] px-2.5 py-1.5 text-[12px] text-white shadow-lg ${hover.compact ? "" : "w-max max-w-[360px]"}`}
                  style={
                    hover.compact
                      ? { left: 0, right: 0, top: hover.y + 16 }
                      : {
                          left: hover.x + 12,
                          top: hover.y + 12,
                          transform: hover.flip ? "translateX(calc(-100% - 24px))" : undefined,
                        }
                  }
                >
                  {hover.kind === "station" ? (
                    <p className="font-bold whitespace-nowrap">{hover.station.name}</p>
                  ) : (
                    <table className="w-full border-separate border-spacing-x-2">
                      <tbody>
                        <tr>
                          <th className="text-left font-normal text-[#bbb]">자치구</th>
                          <td className="text-right font-bold">{hover.district.name}</td>
                        </tr>
                        {allocation && (
                          <tr className={metricKey === "allocation" ? "text-[#9fe0c3]" : undefined}>
                            <th className="text-left font-normal text-[#bbb]">신규 배분 ({allocation.strategy})</th>
                            <td className="text-right whitespace-nowrap">
                              {(newCctvByDistrict.get(hover.district.name) ?? 0).toLocaleString()}대
                            </td>
                          </tr>
                        )}
                        {data.metrics.map((metric) => (
                          <tr className={metric.key === metricKey ? "text-[#ffb3a7]" : undefined} key={metric.key}>
                            <th className="text-left font-normal text-[#bbb]">{metric.label}</th>
                            <td className="text-right whitespace-nowrap">{formatValue(metric, hover.district.values[metric.key])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>

            {/* 범례 (folium 지도 왼쪽 아래) */}
            <div className="mt-2 text-[12px]">
              {metricKey === "allocation" ? (
                <>
                  <p className="font-bold">신규 배분 (자치구별 최대 {allocationMax.toLocaleString()}대 대비)</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    0대
                    {ALLOCATION_COLORS.map((color) => (
                      <i aria-hidden="true" className="h-[15px] w-[27px]" key={color} style={{ background: color }} />
                    ))}
                    {allocationMax.toLocaleString()}대
                  </div>
                </>
              ) : (
                <>
                  <p className="font-bold">선택한 지표 (5분위)</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    낮음
                    {data.quintileColors.map((color) => (
                      <i aria-hidden="true" className="h-[15px] w-[27px]" key={color} style={{ background: color }} />
                    ))}
                    높음
                  </div>
                </>
              )}
              <p className="mt-0.5 text-[#555]">구를 가리키면 모든 값이 보입니다.</p>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {/* 보고 있는 구의 값 (막대 = 25개 구 중 최댓값 대비). 지표 이름을 누르면 지도 색 기준이 바뀐다. */}
            <section
              aria-label="선택한 구의 지표"
              aria-live="polite"
              className="flex flex-col gap-3 rounded-lg border border-[#e3e6ec] p-3 text-[12px]"
            >
              <h4 className="text-[16px] font-bold">{selectedDistrict?.name}</h4>
              {allocation && selectedDistrict && (
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      aria-pressed={metricKey === "allocation"}
                      className={`-mx-1 min-h-7 rounded px-1 text-left leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-[#1f6f5c] ${metricKey === "allocation" ? "font-bold text-[#1f6f5c]" : ""}`}
                      onClick={() => setMetricKey("allocation")}
                      title="눌러서 지도 색 기준으로 보기"
                      type="button"
                    >
                      신규 배분 ({allocation.strategy})
                    </button>
                    <span className="pt-1 font-bold whitespace-nowrap tabular-nums">
                      {(newCctvByDistrict.get(selectedDistrict.name) ?? 0).toLocaleString()}대
                    </span>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-[#eceef2]">
                    <div
                      className={`h-full rounded-full ${metricKey === "allocation" ? "bg-[#1f6f5c]" : "bg-[#9aa0aa]"}`}
                      style={{ width: `${allocationRatio(selectedDistrict) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              {selectedDistrict &&
                data.metrics.map((metric) => {
                  const active = metric.key === metricKey;
                  const value = selectedDistrict.values[metric.key];
                  const max = data.metricMax[metric.key];
                  const ratio = max > 0 ? Math.min(1, value / max) : 0;
                  return (
                    <div key={metric.key}>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          aria-pressed={active}
                          className={`-mx-1 min-h-7 rounded px-1 text-left leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-[#a50f15] ${active ? "font-bold text-[#a50f15]" : ""}`}
                          onClick={() => setMetricKey(metric.key)}
                          title="눌러서 지도 색 기준으로 보기"
                          type="button"
                        >
                          {metric.shortLabel}
                        </button>
                        <span className="pt-1 font-bold whitespace-nowrap tabular-nums">{formatValue(metric, value)}</span>
                      </div>
                      <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-[#eceef2]">
                        <div
                          className={`h-full rounded-full ${active ? "bg-[#a50f15]" : "bg-[#9aa0aa]"}`}
                          style={{ width: `${ratio * 100}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              <label className="flex min-h-8 border-t border-[#e3e6ec] pt-2 cursor-pointer items-center gap-1.5">
                <input
                  checked={showStations}
                  className="size-4 accent-[#a50f15]"
                  onChange={(event) => setShowStations(event.target.checked)}
                  type="checkbox"
                />
                경찰서 위치
              </label>
              <p className="text-[#666]">
                막대 길이는 25개 구 중 최댓값 대비 비율입니다.{allocation && " 신규 배분은 자치구별 최대 대비입니다."}
              </p>
            </section>

            {/* 지표별 배분 비중을 정해 백엔드로 전송한다 */}
            <CctvWeightForm metrics={data.metrics} />
          </div>
        </div>
      </div>
    </div>
  );
}
