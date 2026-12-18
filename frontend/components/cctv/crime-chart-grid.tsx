import type { ChartCell, CorrelationTab } from "@/lib/crime-analysis-api";

const WIDTH = 260;
const HEIGHT = 230;
const MARGIN = { top: 12, right: 12, bottom: 44, left: 56 };
const PLOT_WIDTH = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_HEIGHT = HEIGHT - MARGIN.top - MARGIN.bottom;
const COLOR = "#4c72b0";

// 축 눈금을 1·2·2.5·5 × 10ⁿ 간격으로 고른다. (화면 표시용)
function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((unit) => unit * power).find((candidate) => candidate >= raw) ?? raw;
  const ticks: number[] = [];
  for (let tick = Math.ceil(min / step) * step; tick <= max + step * 1e-9; tick += step) {
    ticks.push(Number(tick.toFixed(10)));
  }
  return ticks;
}

function formatTick(value: number): string {
  if (Math.abs(value) >= 10000) return `${(value / 10000).toLocaleString()}만`;
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function padded(min: number, max: number): [number, number] {
  const pad = (max - min || 1) * 0.06;
  return [min - pad, max + pad];
}

function domains(cell: ChartCell): { x: [number, number]; y: [number, number] } {
  if (cell.kind === "histogram") {
    const maxCount = Math.max(...cell.bins.map((bin) => bin.count));
    return { x: padded(cell.bins[0].start, cell.bins[cell.bins.length - 1].end), y: [0, maxCount * 1.06] };
  }
  const xs = cell.points.map((point) => point.x);
  const ys = [...cell.points.map((point) => point.y), ...cell.band.flatMap((point) => [point.low, point.high])];
  return { x: padded(Math.min(...xs), Math.max(...xs)), y: padded(Math.min(...ys), Math.max(...ys)) };
}

// 산점도(점, 회귀선, 95% 신뢰구간) 또는 히스토그램 한 칸. 계산은 백엔드가 하고 여기서는 그리기만 한다.
function ChartCellSvg({ cell, clipId }: { cell: ChartCell; clipId: string }) {
  const { x: xDomain, y: yDomain } = domains(cell);
  const scaleX = (value: number) => MARGIN.left + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * PLOT_WIDTH;
  const scaleY = (value: number) => MARGIN.top + PLOT_HEIGHT - ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * PLOT_HEIGHT;
  const xTicks = niceTicks(xDomain[0], xDomain[1], 4).filter((tick) => tick >= xDomain[0] && tick <= xDomain[1]);
  const yTicks = niceTicks(yDomain[0], yDomain[1], 5).filter((tick) => tick >= yDomain[0] && tick <= yDomain[1]);
  const bandPath =
    cell.band.length > 0
      ? `M${cell.band.map((point) => `${scaleX(point.x)},${scaleY(point.high)}`).join("L")}L${[...cell.band]
          .reverse()
          .map((point) => `${scaleX(point.x)},${scaleY(point.low)}`)
          .join("L")}Z`
      : "";

  return (
    <svg
      aria-label={cell.kind === "histogram" ? `${cell.x_label} 분포` : `${cell.x_label}와 ${cell.y_label}의 관계`}
      className="block h-auto w-full"
      role="img"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    >
      <rect fill="#ffffff" height={PLOT_HEIGHT} stroke="#333" width={PLOT_WIDTH} x={MARGIN.left} y={MARGIN.top} />
      <defs>
        <clipPath id={clipId}>
          <rect height={PLOT_HEIGHT} width={PLOT_WIDTH} x={MARGIN.left} y={MARGIN.top} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {cell.kind === "histogram" &&
          cell.bins.map((bin) => (
            <rect
              fill={COLOR}
              fillOpacity={0.8}
              height={scaleY(0) - scaleY(bin.count)}
              key={bin.start}
              stroke="#ffffff"
              width={Math.max(0, scaleX(bin.end) - scaleX(bin.start))}
              x={scaleX(bin.start)}
              y={scaleY(bin.count)}
            >
              <title>{`${formatTick(bin.start)}~${formatTick(bin.end)}: ${bin.count}개 구`}</title>
            </rect>
          ))}
        {cell.kind === "scatter" && (
          <>
            <path d={bandPath} fill={COLOR} fillOpacity={0.15} />
            {cell.slope !== null && cell.intercept !== null && (
              <line
                stroke={COLOR}
                strokeWidth={1.8}
                x1={scaleX(cell.band[0].x)}
                x2={scaleX(cell.band[cell.band.length - 1].x)}
                y1={scaleY(cell.slope * cell.band[0].x + cell.intercept)}
                y2={scaleY(cell.slope * cell.band[cell.band.length - 1].x + cell.intercept)}
              />
            )}
            {cell.points.map((point) => (
              <circle cx={scaleX(point.x)} cy={scaleY(point.y)} fill={COLOR} key={point.district} r={3.6}>
                <title>{`${point.district} · ${cell.x_label}: ${formatTick(point.x)} · ${cell.y_label}: ${formatTick(point.y)}`}</title>
              </circle>
            ))}
          </>
        )}
      </g>

      {cell.kind === "scatter" && cell.correlation !== null && (
        <text className="fill-[#222] text-[11px]" x={MARGIN.left + 6} y={MARGIN.top + 15}>
          {`r = ${cell.correlation >= 0 ? "+" : ""}${cell.correlation.toFixed(2)}`}
        </text>
      )}

      <g aria-hidden="true" className="fill-[#333] text-[10px]">
        {xTicks.map((tick) => (
          <g key={`x${tick}`}>
            <line stroke="#333" x1={scaleX(tick)} x2={scaleX(tick)} y1={MARGIN.top + PLOT_HEIGHT} y2={MARGIN.top + PLOT_HEIGHT + 4} />
            <text textAnchor="middle" x={scaleX(tick)} y={MARGIN.top + PLOT_HEIGHT + 15}>
              {formatTick(tick)}
            </text>
          </g>
        ))}
        {yTicks.map((tick) => (
          <g key={`y${tick}`}>
            <line stroke="#333" x1={MARGIN.left - 4} x2={MARGIN.left} y1={scaleY(tick)} y2={scaleY(tick)} />
            <text dominantBaseline="middle" textAnchor="end" x={MARGIN.left - 6} y={scaleY(tick)}>
              {formatTick(tick)}
            </text>
          </g>
        ))}
        <text className="text-[11px]" textAnchor="middle" x={MARGIN.left + PLOT_WIDTH / 2} y={HEIGHT - 8}>
          {cell.x_label}
        </text>
        <text className="text-[11px]" textAnchor="middle" transform={`translate(12 ${MARGIN.top + PLOT_HEIGHT / 2}) rotate(-90)`}>
          {cell.y_label}
        </text>
      </g>
    </svg>
  );
}

// 한 탭의 그래프 칸들을 column_count개씩 한 줄에 놓는다. 좁은 화면에서는 한 줄에 하나.
export function CrimeChartGrid({ tab }: { tab: CorrelationTab }) {
  return (
    <div
      className="grid gap-2 max-[560px]:grid-cols-1!"
      style={{ gridTemplateColumns: `repeat(${tab.column_count}, minmax(0, 1fr))` }}
    >
      {tab.cells.map((cell, index) => (
        <ChartCellSvg cell={cell} clipId={`crime-clip-${tab.tab_id}-${index}`} key={`${tab.tab_id}-${index}`} />
      ))}
    </div>
  );
}
