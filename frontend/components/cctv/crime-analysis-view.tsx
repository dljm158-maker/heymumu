"use client";

import { useEffect, useState } from "react";
import { AnalysisStatusMessage } from "@/components/cctv/crime-analysis-panels";
import { CrimeChartGrid } from "@/components/cctv/crime-chart-grid";
import { CrimeHeatmap } from "@/components/cctv/crime-heatmap";
import { fetchCrimeAnalysis } from "@/lib/crime-analysis-api";
import type { CrimeAnalysisStatus } from "@/lib/crime-analysis-api";

// /cctv/analysis?view=<tab_id 또는 heatmap_id>: 09의 그래프 하나를 크게 보여 준다.
export function CrimeAnalysisView({ viewId }: { viewId: string }) {
  const [analysis, setAnalysis] = useState<CrimeAnalysisStatus>({ kind: "loading" });

  useEffect(() => {
    let isCurrent = true;
    fetchCrimeAnalysis().then((result) => {
      if (isCurrent) setAnalysis(result);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  if (analysis.kind !== "ready") return <AnalysisStatusMessage status={analysis} />;

  const tab = analysis.data.correlation_tabs.find((item) => item.tab_id === viewId);
  const heatmap = analysis.data.heatmaps.find((item) => item.heatmap_id === viewId);
  const title = tab?.title ?? heatmap?.title;
  if (!title) {
    return <p className="text-[14px] text-[#b42318]">찾는 그래프가 없습니다. CCTV 페이지에서 그래프를 다시 눌러 주세요.</p>;
  }

  return (
    <>
      <h1 className="text-[22px] font-[750]" id="cctv-analysis-title">
        {title}
      </h1>
      <p className="text-[13px] leading-[1.6] text-muted-foreground">{tab?.description ?? heatmap?.description}</p>
      <div className="rounded-2xl bg-white p-3 sm:p-5">
        {tab && <CrimeChartGrid tab={tab} />}
        {heatmap && (
          <div className="[&_svg]:max-w-[900px]">
            <CrimeHeatmap heatmap={heatmap} />
          </div>
        )}
      </div>
    </>
  );
}
