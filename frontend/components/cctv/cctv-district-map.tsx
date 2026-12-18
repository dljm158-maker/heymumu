"use client";

import { useState } from "react";
import type { PointerEvent } from "react";
import type { CctvMapData, MapDistrict, MapMetric, MapPoliceStation, MetricKey } from "@/lib/cctv-map-data";

// flip: 마우스가 오른쪽에 있으면 안내 상자를 왼쪽에 띄워 화면 밖으로 나가지 않게 한다.
// compact: 지도가 좁으면(휴대폰) 안내 상자를 지도 너비에 맞춰 펼친다.
type Position = { x: number; y: number; flip: boolean; compact: boolean };
type HoverState =
  | ({ kind: "district"; district: MapDistrict } & Position)
  | ({ kind: "station"; station: MapPoliceStation } & Position)
  | null;

// 지도는 화면 너비에 맞춰 줄어들므로, 휴대폰에서는 SVG 안 글자를 키워 읽을 수 있게 한다.
const axisTextClass = "fill-[#444] text-[11px] max-[480px]:text-[22px]";
const titleTextClass = "fill-[#222] text-[12px] font-bold max-[480px]:text-[22px]";

function formatValue(metric: MapMetric, value: number): string {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: metric.digits, minimumFractionDigits: metric.digits })}${metric.unit}`;
}

// backend/seoul/data/derived_data/_seoul_map.html(folium 지도)을 옮긴 SVG 지도.
// 지표 5개 중 하나를 골라 5분위 색으로 칠하고, 경찰서 위치를 켜고 끌 수 있다.
// 오른쪽 막대로 지표별 배분 비중(0~100%)을 정하고 합계를 보여 준다.
// href가 있으면 지도를 누를 때 그 주소를 새 탭에서 연다.
export function CctvDistrictMap({ data, href }: { data: CctvMapData; href?: string }) {
  const [metricKey, setMetricKey] = useState<MetricKey>("cctv_count");
  const [showStations, setShowStations] = useState(true);
  // 배분에 쓸 지표별 비중(0~100%). 처음에는 다섯 지표를 똑같이 20%씩 둔다.
  const [weights, setWeights] = useState<Record<MetricKey, number>>(() =>
    Object.fromEntries(data.metrics.map((metric) => [metric.key, 20])) as Record<MetricKey, number>,
  );
  const weightTotal = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  const [hover, setHover] = useState<HoverState>(null);
  const { plot } = data;
  const hoveredDistrict = hover?.kind === "district" ? hover.district : null;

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
          fill={district.colors[metricKey]}
          fillOpacity={0.85}
          key={district.name}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(event) => {
            const position = pointerPosition(event);
            if (position) setHover({ kind: "district", district, ...position });
          }}
          stroke="#ffffff"
          strokeWidth={2}
        >
          <title>{district.name}</title>
        </path>
      ))}

      {/* 가리킨 구의 테두리를 진하게 (folium의 강조 효과) */}
      {hoveredDistrict && (
        <path
          aria-hidden="true"
          d={hoveredDistrict.path}
          fill="none"
          pointerEvents="none"
          stroke="#333333"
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
              <p className="font-bold">선택한 지표 (5분위)</p>
              <div className="mt-1 flex items-center gap-1.5">
                낮음
                {data.quintileColors.map((color) => (
                  <i aria-hidden="true" className="h-[15px] w-[27px]" key={color} style={{ background: color }} />
                ))}
                높음
              </div>
              <p className="mt-0.5 text-[#555]">구를 가리키면 모든 값이 보입니다.</p>
            </div>
          </div>

          {/* 지표별 배분 비중 (folium 지도의 층 선택을 대신한다). 배분 계산은 아직 하지 않는다. */}
          <fieldset className="flex flex-col gap-3 rounded-lg border border-[#e3e6ec] p-3 text-[12px]">
            <legend className="px-1 font-bold">지표별 배분 비중</legend>
            {data.metrics.map((metric) => {
              const active = metric.key === metricKey;
              return (
                <div key={metric.key}>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      aria-pressed={active}
                      className={`-mx-1 min-h-8 rounded px-1 text-left leading-snug hover:underline focus-visible:outline-2 focus-visible:outline-[#a50f15] ${active ? "font-bold text-[#a50f15]" : ""}`}
                      onClick={() => setMetricKey(metric.key)}
                      title="눌러서 지도 색 기준으로 보기"
                      type="button"
                    >
                      {active && <span aria-hidden="true">● </span>}
                      {metric.label}
                    </button>
                    <output className="pt-1.5 font-bold tabular-nums" htmlFor={`cctv-weight-${metric.key}`}>
                      {weights[metric.key]}%
                    </output>
                  </div>
                  <input
                    aria-label={`${metric.label} 비중`}
                    className="h-6 w-full cursor-pointer accent-[#a50f15]"
                    id={`cctv-weight-${metric.key}`}
                    max={100}
                    min={0}
                    onChange={(event) => setWeights({ ...weights, [metric.key]: Number(event.target.value) })}
                    step={1}
                    type="range"
                    value={weights[metric.key]}
                  />
                </div>
              );
            })}
            <div className="flex items-center justify-between border-t border-[#e3e6ec] pt-2 text-[13px]">
              <span className="font-bold">합계</span>
              <output aria-live="polite" className="font-bold tabular-nums">
                {weightTotal}%
              </output>
            </div>
            <p className="text-[#666]">지표 이름을 누르면 지도 색 기준이 바뀝니다. 비중은 아직 배분 계산에 쓰이지 않습니다.</p>
            <label className="flex min-h-8 cursor-pointer items-center gap-1.5">
              <input
                checked={showStations}
                className="size-4 accent-[#a50f15]"
                onChange={(event) => setShowStations(event.target.checked)}
                type="checkbox"
              />
              경찰서 위치
            </label>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
