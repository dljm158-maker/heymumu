import type { Heatmap } from "@/lib/crime-analysis-api";

// seaborn 'rocket' 색 (0 = 어두운 보라, 1 = 밝은 살구색). 100 이상은 가장 밝은 색.
const ROCKET_STOPS: [number, string][] = [
  [0, "#03051a"],
  [0.1, "#35193e"],
  [0.25, "#701f57"],
  [0.4, "#ad1759"],
  [0.55, "#e13342"],
  [0.7, "#f37651"],
  [0.85, "#f6b48f"],
  [1, "#faebdd"],
];
const COLOR_MAX = 100;
const LEGEND_TICKS = [0, 20, 40, 60, 80, 100];

const LABEL_WIDTH = 70;
const CELL_WIDTH = 74;
const CELL_HEIGHT = 22;
const TOP = 8;
const BAR_GAP = 30;
const BAR_WIDTH = 16;

function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [number, number, number];
}

export function rocketColor(ratio: number): string {
  const t = Math.min(1, Math.max(0, ratio));
  const upper = ROCKET_STOPS.findIndex(([stop]) => stop >= t);
  if (upper <= 0) return ROCKET_STOPS[0][1];
  const [startStop, startHex] = ROCKET_STOPS[upper - 1];
  const [endStop, endHex] = ROCKET_STOPS[upper];
  const mix = (t - startStop) / (endStop - startStop);
  const [r1, g1, b1] = hexToRgb(startHex);
  const [r2, g2, b2] = hexToRgb(endHex);
  return `rgb(${Math.round(r1 + (r2 - r1) * mix)} ${Math.round(g1 + (g2 - g1) * mix)} ${Math.round(b1 + (b2 - b1) * mix)})`;
}

// 백엔드가 계산한 자치구 × 범죄 유형 표를 색칸으로 그린다. 값은 그대로 쓰고 색만 0~100에 맞춘다.
export function CrimeHeatmap({ heatmap }: { heatmap: Heatmap }) {
  const gridWidth = heatmap.columns.length * CELL_WIDTH;
  const gridHeight = heatmap.rows.length * CELL_HEIGHT;
  const barX = LABEL_WIDTH + gridWidth + BAR_GAP;
  const width = barX + BAR_WIDTH + 64;
  const height = TOP + gridHeight + 34;
  const gradientId = `cctv-heatmap-gradient-${heatmap.heatmap_id}`;

  return (
    <svg
      aria-label={`${heatmap.title} 히트맵`}
      className="mx-auto block h-auto w-full max-w-[620px]"
      role="img"
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="1" y2="0">
          {ROCKET_STOPS.map(([stop, color]) => (
            <stop key={stop} offset={stop} stopColor={color} />
          ))}
        </linearGradient>
      </defs>

      {heatmap.rows.map((row, rowIndex) => {
        const y = TOP + rowIndex * CELL_HEIGHT;
        return (
          <g key={row.district}>
            <text className="fill-[#222] text-[11px]" dominantBaseline="middle" textAnchor="end" x={LABEL_WIDTH - 8} y={y + CELL_HEIGHT / 2}>
              {row.district}
            </text>
            {row.values.map((value, columnIndex) => {
              const x = LABEL_WIDTH + columnIndex * CELL_WIDTH;
              const ratio = value === null ? 0 : value / COLOR_MAX;
              return (
                <g key={heatmap.columns[columnIndex]}>
                  <rect
                    fill={value === null ? "#e5e5e5" : rocketColor(ratio)}
                    height={CELL_HEIGHT}
                    stroke="#ffffff"
                    strokeWidth={1}
                    width={CELL_WIDTH}
                    x={x}
                    y={y}
                  >
                    <title>{`${row.district} · ${heatmap.columns[columnIndex]}: ${value === null ? "계산 안 함 (발생 0건)" : value.toFixed(1)}`}</title>
                  </rect>
                  <text
                    className={`pointer-events-none text-[11px] tabular-nums ${value !== null && ratio < 0.5 ? "fill-white" : "fill-[#222]"}`}
                    dominantBaseline="middle"
                    textAnchor="middle"
                    x={x + CELL_WIDTH / 2}
                    y={y + CELL_HEIGHT / 2}
                  >
                    {value === null ? "–" : value.toFixed(1)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}

      {heatmap.columns.map((column, columnIndex) => (
        <text
          className="fill-[#222] text-[11px]"
          key={column}
          textAnchor="middle"
          x={LABEL_WIDTH + columnIndex * CELL_WIDTH + CELL_WIDTH / 2}
          y={TOP + gridHeight + 18}
        >
          {column}
        </text>
      ))}

      {/* 색 막대 범례 */}
      <rect fill={`url(#${gradientId})`} height={gridHeight * 0.85} width={BAR_WIDTH} x={barX} y={TOP + gridHeight * 0.075} />
      {LEGEND_TICKS.map((tick) => {
        const y = TOP + gridHeight * 0.075 + gridHeight * 0.85 * (1 - tick / COLOR_MAX);
        return (
          <g key={tick}>
            <line stroke="#444" x1={barX + BAR_WIDTH} x2={barX + BAR_WIDTH + 4} y1={y} y2={y} />
            <text className="fill-[#222] text-[10px]" dominantBaseline="middle" x={barX + BAR_WIDTH + 7} y={y}>
              {tick}
            </text>
          </g>
        );
      })}
      <text
        className="fill-[#222] text-[11px]"
        textAnchor="middle"
        transform={`translate(${barX + BAR_WIDTH + 44} ${TOP + gridHeight / 2}) rotate(90)`}
      >
        {heatmap.legend_label}
      </text>
    </svg>
  );
}
