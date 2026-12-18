"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { TabButtons } from "@/components/cctv/compare-section";
import { CrimeChartGrid } from "@/components/cctv/crime-chart-grid";
import { CrimeHeatmap } from "@/components/cctv/crime-heatmap";
import { borderClass, mutedClass } from "@/components/cctv/cctv-ui";
import { analysisViewHref } from "@/lib/crime-analysis-api";
import type { CorrelationTab, CrimeAnalysisStatus, Heatmap } from "@/lib/crime-analysis-api";

// 설명 + 그래프(누르면 새 탭에서 크게) + 안내 문구를 담는 밝은 상자
function ChartFrame({ description, href, children }: { description: string; href: string; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border bg-[#fafafa] p-4 dark:bg-[#1e2030] ${borderClass}`}>
      <p className="mb-3 text-[13px] leading-[1.6]">{description}</p>
      <a
        aria-label="그래프를 새 탭에서 크게 보기"
        className="block rounded-xl bg-white p-3 focus-visible:outline-3 focus-visible:outline-[#1f6f5c]"
        href={href}
        rel="noopener noreferrer"
        target="_blank"
        title="눌러서 새 탭에서 크게 보기"
      >
        {children}
      </a>
      <p className={`mt-2 text-center ${mutedClass}`}>그래프를 선택하면 새 탭에서 확대할 수 있습니다.</p>
    </div>
  );
}

// 불러오는 중이거나 실패하면 그 상태를 그대로 보여 준다.
export function AnalysisStatusMessage({ status }: { status: CrimeAnalysisStatus }) {
  if (status.kind === "failed") {
    return (
      <p className="rounded-lg border border-[#f1c0c0] bg-[#fff4f4] px-3 py-2 text-[13px] text-[#b42318]" role="alert">
        분석 자료를 불러오지 못했습니다. 백엔드 서버가 켜져 있는지 확인한 뒤 탭을 다시 눌러 주세요.
      </p>
    );
  }
  return <p className={`py-10 text-center ${mutedClass}`}>분석 자료를 불러오는 중입니다…</p>;
}

// '범죄 상관관계' 탭: 4개의 산점도 묶음 중 하나를 고른다.
export function CorrelationPanel({ tabs }: { tabs: CorrelationTab[] }) {
  const [activeTitle, setActiveTitle] = useState(tabs[0]?.title ?? "");
  const active = tabs.find((tab) => tab.title === activeTitle) ?? tabs[0];
  if (!active) return null;
  return (
    <div>
      <TabButtons active={active.title} onChange={setActiveTitle} tabs={tabs.map((tab) => tab.title)} />
      <ChartFrame description={active.description} href={analysisViewHref(active.tab_id)}>
        <CrimeChartGrid tab={active} />
      </ChartFrame>
    </div>
  );
}

// '유형별 히트맵' 탭: 검거율과 발생 지수 중 하나를 고른다.
export function HeatmapPanel({ heatmaps }: { heatmaps: Heatmap[] }) {
  const [activeTitle, setActiveTitle] = useState(heatmaps[0]?.title ?? "");
  const active = heatmaps.find((heatmap) => heatmap.title === activeTitle) ?? heatmaps[0];
  if (!active) return null;
  return (
    <div>
      <TabButtons active={active.title} onChange={setActiveTitle} tabs={heatmaps.map((heatmap) => heatmap.title)} />
      <ChartFrame description={active.description} href={analysisViewHref(active.heatmap_id)}>
        <CrimeHeatmap heatmap={active} />
      </ChartFrame>
    </div>
  );
}
