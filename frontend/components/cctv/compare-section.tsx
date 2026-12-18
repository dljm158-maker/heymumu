"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  EMPTY_NOTE,
  EmptyFrame,
  SectionTitle,
  SubTitle,
  borderClass,
  boxClass,
  mutedClass,
} from "@/components/cctv/cctv-ui";

const SCATTER_TABS = ["범죄 유형 간 관계", "인구·CCTV와 범죄", "인구·CCTV와 검거율", "인구 대비 관계"];
const HEATMAP_TABS = ["범죄율 정규화", "검거율 정규화"];

// 데이터로 분석한 뒤 채울 해석 문장. null이면 안내 문구가 보인다.
const ALLOCATION_NOTE: string | null = null;

export function TabButtons({
  tabs,
  active,
  onChange,
}: {
  tabs: string[];
  active: string;
  onChange: (tab: string) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <Button
          aria-pressed={tab === active}
          className={cn(
            "h-8 rounded-md px-3 text-[12px]",
            tab === active && "bg-[#1f6f5c] text-white hover:bg-[#1f6f5c]/90 dark:bg-[#2f8f77]",
          )}
          key={tab}
          onClick={() => onChange(tab)}
          variant={tab === active ? "default" : "outline"}
        >
          {tab}
        </Button>
      ))}
    </div>
  );
}

// 05 자치구별 지표 비교
export function CompareSection() {
  const [scatterTab, setScatterTab] = useState(SCATTER_TABS[0]);
  const [heatmapTab, setHeatmapTab] = useState(HEATMAP_TABS[0]);

  return (
    <section aria-labelledby="cctv-compare">
      <SectionTitle id="cctv-compare">05 자치구별 지표 비교</SectionTitle>

      <SubTitle className="mt-0">1. 산점도로 상관관계 읽기</SubTitle>
      <p className={`mb-3 leading-[1.6] ${mutedClass}`}>
        04에서 만든 2021년 서울 25개 구의 지표를 짝지어 비교합니다. 점 하나는 자치구 한 곳이고, 선이
        오른쪽 위로 향할수록 두 지표가 함께 커지는 관계입니다. r 값이 1에 가까울수록 관계가 강합니다.
      </p>
      <TabButtons active={scatterTab} onChange={setScatterTab} tabs={SCATTER_TABS} />
      <div className={`rounded-2xl border bg-[#fafafa] p-4 dark:bg-[#1e2030] ${borderClass}`}>
        <EmptyFrame className="min-h-[420px] bg-card" label={`${scatterTab} 산점도`} />
        <p className={`mt-2 text-center ${mutedClass}`}>그래프를 선택하면 새 창에서 확대할 수 있습니다.</p>
      </div>

      <SubTitle>2. 히트맵으로 25개 구 비교하기</SubTitle>
      <p className={`mb-3 leading-[1.6] ${mutedClass}`}>
        범죄 유형마다 25개 구 중 가장 큰 값을 100으로 맞춰 색으로 비교합니다. 색이 진할수록 다른 구보다
        값이 큽니다.
      </p>
      <TabButtons active={heatmapTab} onChange={setHeatmapTab} tabs={HEATMAP_TABS} />
      <div className={`rounded-2xl border bg-[#fafafa] p-4 dark:bg-[#1e2030] ${borderClass}`}>
        <EmptyFrame className="min-h-[560px] bg-card" label={`${heatmapTab} 히트맵`} />
        <p className={`mt-2 text-center ${mutedClass}`}>그래프를 선택하면 새 창에서 확대할 수 있습니다.</p>
      </div>

      <div className={`mt-5 ${boxClass}`}>
        <p className="text-[14px] font-bold">어떤 구에 먼저 배분할까?</p>
        <p className={`mt-2 leading-[1.6] ${mutedClass}`}>{ALLOCATION_NOTE ?? EMPTY_NOTE}</p>
      </div>
      <p className={`mt-3 ${mutedClass}`}>
        자료: 2021년 서울시 5대 범죄, CCTV 설치현황, 주민등록인구 통계. 그래프는 Seaborn으로 그립니다.
      </p>
    </section>
  );
}
