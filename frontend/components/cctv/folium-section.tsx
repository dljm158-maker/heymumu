"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { Bot, ChartColumn, RotateCcw, Scale, Send, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CctvDistrictMap } from "@/components/cctv/cctv-district-map";
import { AnalysisStatusMessage, CorrelationPanel, HeatmapPanel } from "@/components/cctv/crime-analysis-panels";
import { fetchCrimeAnalysis } from "@/lib/crime-analysis-api";
import type { CrimeAnalysisStatus } from "@/lib/crime-analysis-api";
import { requestAllocation } from "@/lib/cctv-allocation-api";
import type { AllocationResult, AllocationStatus } from "@/lib/cctv-allocation-api";
import type { CctvMapData } from "@/lib/cctv-map-data";
import {
  SectionTitle,
  SubTitle,
  borderClass,
  boxClass,
  darkPanelClass,
  mutedClass,
} from "@/components/cctv/cctv-ui";

const STRATEGY_OPTIONS = ["균등 배분", "비례 배분", "가중치 배분", "탐욕 알고리즘", "정수계획법", "유전 알고리즘"];

// 백엔드로 보낼 배분 조건. 키 이름은 API 요청 필드와 맞춘다.
type SimulationSettings = {
  target_year: string;
  total_cctv: string;
  minimum_per_district: string;
  maximum_per_district: string;
  strategy: string;
};

const DEFAULT_SETTINGS: SimulationSettings = {
  target_year: "2027",
  total_cctv: "1000",
  minimum_per_district: "10",
  maximum_per_district: "150",
  strategy: "정수계획법",
};

// 막대로 정하는 값. 범위는 화면 조작용이며, 값이 올바른지는 백엔드가 검사한다.
const SLIDER_FIELDS: {
  key: Exclude<keyof SimulationSettings, "strategy" | "target_year">;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "total_cctv", label: "신규 설치 목표(대)", min: 0, max: 5000, step: 10 },
  { key: "minimum_per_district", label: "자치구별 최소(대)", min: 0, max: 200, step: 1 },
  { key: "maximum_per_district", label: "자치구별 최대(대)", min: 0, max: 200, step: 1 },
];

const DISTRICT_COUNT = 25;
type SliderKey = (typeof SLIDER_FIELDS)[number]["key"];

// 25개 구에 나눌 수 있는 값만 고를 수 있게, 움직인 막대를 다른 두 값에 맞춰 멈춘다.
// (최소 × 25 ≤ 목표 ≤ 최대 × 25, 최소 ≤ 최대) 값 검사는 백엔드가 그대로 다시 한다.
function clampSliderValue(settings: SimulationSettings, key: SliderKey, value: number): number {
  const total = Number(settings.total_cctv) || 0;
  const minimum = Number(settings.minimum_per_district) || 0;
  const maximum = Number(settings.maximum_per_district) || 0;
  const [low, high] =
    key === "total_cctv"
      ? [minimum * DISTRICT_COUNT, maximum * DISTRICT_COUNT]
      : key === "minimum_per_district"
        ? [0, Math.min(Math.floor(total / DISTRICT_COUNT), maximum)]
        : [Math.max(Math.ceil(total / DISTRICT_COUNT), minimum), Infinity];
  return Math.min(Math.max(value, low), high);
}

// 녹색 막대와 흰 손잡이 (첨부 화면 기준)
const sliderColorClass =
  "[&_[data-slot=slider-range]]:bg-[#1f6f5c] [&_[data-slot=slider-thumb]]:size-4 [&_[data-slot=slider-thumb]]:border-2 [&_[data-slot=slider-thumb]]:border-[#1f6f5c] [&_[data-slot=slider-track]]:h-1.5 [&_[data-slot=slider-track]]:bg-[#dfe7e4]";

const AGENT_LEVELS = [
  {
    title: "Seoul — 자원 배분 최적화",
    patterns: "Strategy · Builder · Chain of Responsibility · Facade",
    detail: "총량과 자치구별 한도를 지키면서 배분 목표에 가장 잘 맞는 안을 찾습니다.",
  },
  {
    title: "AI Agent — 자연어 기반 의사결정",
    patterns: "Command · Builder · Strategy · Facade",
    detail: "사용자의 자연어 질문을 실행 가능한 분석 요청으로 바꿉니다.",
  },
];

// 빈 칸은 null로 보내 백엔드가 "입력해 주세요"로 알려 주게 한다.
function toNumberOrNull(value: string): number | null {
  return value.trim() === "" ? null : Number(value);
}

// 배분 결과를 쉬운 문구로 보여 준다. 여러 오류는 줄마다 하나씩 나온다.
function AllocationMessage({ status }: { status: AllocationStatus }) {
  if (status.kind === "idle") {
    return null;
  }
  const view = {
    allocating: { className: "border-[#d0d7de] bg-[#f6f8fa] text-[#444]", title: "배분하는 중입니다…", body: "" },
    allocated: { className: "border-[#b7dfc9] bg-[#eefaf3] text-[#1f6f5c]", title: "배분 완료", body: "" },
    invalid: { className: "border-[#f1c0c0] bg-[#fff4f4] text-[#b42318]", title: "입력 오류가 있어요", body: "" },
    failed: {
      className: "border-[#f1c0c0] bg-[#fff4f4] text-[#b42318]",
      title: "서버에 연결하지 못했어요",
      body: "백엔드 서버가 켜져 있는지 확인한 뒤 다시 눌러 주세요.",
    },
  }[status.kind];
  const body =
    status.kind === "allocated" ? status.result.message : status.kind === "invalid" ? status.message : view.body;
  return (
    <div aria-live="polite" className={`mt-3 rounded-lg border px-3 py-2 text-[13px] ${view.className}`} role="status">
      <p className="font-bold">{view.title}</p>
      {body && <p className="mt-0.5 whitespace-pre-line">{body}</p>}
    </div>
  );
}

// 25개 구의 기존 대수, 신규 배분, 배분 후 합계 (백엔드가 돌려준 순서 그대로)
function AllocationTable({ result }: { result: AllocationResult }) {
  return (
    <div className="mt-3 max-h-[360px] overflow-y-auto rounded-lg border">
      <Table className="text-[12px]">
        <TableHeader className="sticky top-0 bg-background">
          <TableRow>
            <TableHead>자치구</TableHead>
            <TableHead className="text-right">기존(2025)</TableHead>
            <TableHead className="text-right">신규 배분</TableHead>
            <TableHead className="text-right">배분 후</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.districts.map((item) => (
            <TableRow key={item.district}>
              <TableCell>{item.district}</TableCell>
              <TableCell className="text-right tabular-nums">{item.existing_cctv.toLocaleString()}</TableCell>
              <TableCell className="text-right font-bold tabular-nums text-[#1f6f5c]">
                {item.new_cctv.toLocaleString()}
              </TableCell>
              <TableCell className="text-right tabular-nums">{item.after_cctv.toLocaleString()}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// 09 Folium 지도 시각화
// mapData: 서버에서 데이터를 읽어 만든 서울 구별 지도 값 (cctv-view.tsx에서 넘겨준다)
export function FoliumSection({ mapData }: { mapData: CctvMapData }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [allocationStatus, setAllocationStatus] = useState<AllocationStatus>({ kind: "idle" });
  // 새 배분 결과를 받을 때마다 지도를 새로 그려 '신규 배분' 색으로 시작하게 한다.
  const [allocationCount, setAllocationCount] = useState(0);
  const allocation = allocationStatus.kind === "allocated" ? allocationStatus.result : undefined;
  // 시뮬레이션 카드 제목 아래 세 칸. 배분 결과가 있으면 그 값을 보여 준다.
  const simulationStats = [
    { label: "분석 대상", value: "25개 구" },
    { label: "신규 설치 목표", value: `${(allocation?.total_cctv ?? 1000).toLocaleString()}대` },
    { label: "배분 전략", value: allocation ? allocation.strategy : `${STRATEGY_OPTIONS.length}종` },
  ];
  // 지도 아래 탭. 상관관계·히트맵 자료는 처음 그 탭을 열 때 백엔드에서 한 번 받는다.
  const [viewTab, setViewTab] = useState("map");
  const [analysis, setAnalysis] = useState<CrimeAnalysisStatus>({ kind: "idle" });

  async function handleViewTabChange(value: unknown) {
    if (typeof value !== "string") return;
    setViewTab(value);
    if (value !== "map" && (analysis.kind === "idle" || analysis.kind === "failed")) {
      setAnalysis({ kind: "loading" });
      setAnalysis(await fetchCrimeAnalysis());
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAllocationStatus({ kind: "allocating" });
    const status = await requestAllocation({
      target_year: toNumberOrNull(settings.target_year),
      total_cctv: toNumberOrNull(settings.total_cctv),
      minimum_per_district: toNumberOrNull(settings.minimum_per_district),
      maximum_per_district: toNumberOrNull(settings.maximum_per_district),
      strategy: settings.strategy,
    });
    setAllocationStatus(status);
    if (status.kind === "allocated") setAllocationCount((count) => count + 1);
  }

  function handleReset() {
    setSettings(DEFAULT_SETTINGS);
    setAllocationStatus({ kind: "idle" });
  }

  return (
    <section aria-labelledby="cctv-folium">
      <SectionTitle id="cctv-folium">09 Folium 지도 시각화</SectionTitle>
      <div className="mx-auto max-w-[720px]">
        <form className={boxClass} onSubmit={handleSubmit}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[14px] font-bold">
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              시뮬레이션 설정
              <Badge className="font-normal" variant="secondary">
                입력 예시
              </Badge>
            </h3>
            <div className="flex gap-2">
              <Button onClick={handleReset} type="button" variant="outline">
                <RotateCcw aria-hidden="true" />
                초기화
              </Button>
              <Button
                className="bg-[#1f6f5c] text-white hover:bg-[#1f6f5c]/90"
                disabled={allocationStatus.kind === "allocating"}
                type="submit"
              >
                <Send aria-hidden="true" />
                전송
              </Button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-[72px_repeat(3,minmax(0,1fr))_140px] items-end gap-4 max-[760px]:grid-cols-2 max-[480px]:grid-cols-1">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[12px]" htmlFor="cctv-target_year">
                배분 연도
              </Label>
              <Input
                id="cctv-target_year"
                inputMode="numeric"
                onChange={(event) => setSettings({ ...settings, target_year: event.target.value })}
                type="number"
                value={settings.target_year}
              />
            </div>
            {SLIDER_FIELDS.map((field) => (
              <div className="flex flex-col gap-2.5 pb-2.5" key={field.key}>
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <Label className="text-[12px]" id={`cctv-${field.key}-label`}>
                    {field.label}
                  </Label>
                  <output className="tabular-nums">{Number(settings[field.key]).toLocaleString()}</output>
                </div>
                <Slider
                  aria-labelledby={`cctv-${field.key}-label`}
                  className={sliderColorClass}
                  max={field.max}
                  min={field.min}
                  onValueChange={(value) => {
                    const next = clampSliderValue(settings, field.key, Array.isArray(value) ? value[0] : value);
                    setSettings({ ...settings, [field.key]: String(next) });
                  }}
                  step={field.step}
                  value={[Number(settings[field.key]) || 0]}
                />
              </div>
            ))}
            <div className="flex flex-col gap-1.5">
              <Label className="text-[12px]" htmlFor="cctv-strategy-select">
                배분 전략
              </Label>
              <Select
                onValueChange={(value) => {
                  if (typeof value === "string") setSettings({ ...settings, strategy: value });
                }}
                value={settings.strategy}
              >
                <SelectTrigger className="w-full" id="cctv-strategy-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STRATEGY_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className={`mt-4 border-t pt-3 ${borderClass} ${mutedClass}`}>
            서울 25개 구 · 균등 배분과 정수계획법(전체 검거율 최대화)을 계산하며, 결과는 아래 표와 지도에 표시됩니다.
            최소·최대는 목표를 25개 구에 나눌 수 있는 범위에서만 움직입니다.
          </p>
          <AllocationMessage status={allocationStatus} />
          {allocation && <AllocationTable result={allocation} />}
        </form>

        <Tabs className="mt-6" onValueChange={handleViewTabChange} value={viewTab}>
          <TabsList className="mb-3" variant="line">
            <TabsTrigger className="px-3 text-[13px] data-active:font-bold" value="map">
              자치구 지도
            </TabsTrigger>
            <TabsTrigger className="px-3 text-[13px] data-active:font-bold" value="correlation">
              범죄 상관관계
            </TabsTrigger>
            <TabsTrigger className="px-3 text-[13px] data-active:font-bold" value="heatmap">
              유형별 히트맵
            </TabsTrigger>
          </TabsList>
          <TabsContent value="map">
            {/* /cctv/map의 "돌아가기" 버튼이 /cctv#cctv-folium-map 으로 이 카드를 가리킨다. 위쪽 고정 머리글에 가리지 않게 여백을 둔다. */}
            <div className={`mt-4 scroll-mt-[150px] ${darkPanelClass} max-[480px]:p-3`} id="cctv-folium-map">
              <h3 className="text-[16px] font-bold">{allocation?.target_year ?? 2027} 서울시 CCTV 배분 시뮬레이션</h3>
              <dl className="mt-3 grid grid-cols-3 gap-2">
                {simulationStats.map((item) => (
                  <div className="rounded-lg bg-black px-3 py-2 max-[480px]:px-2" key={item.label}>
                    <dt className="text-[11px] text-[#aaa]">{item.label}</dt>
                    <dd className="text-[16px] font-bold max-[480px]:text-[14px]">{item.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3">
                <CctvDistrictMap allocation={allocation} data={mapData} href="/cctv/map" key={allocationCount} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
                <div className="rounded-lg bg-black px-3 py-2.5">
                  <ChartColumn aria-hidden="true" className="size-4" />
                  <p className="mt-1 text-[13px] font-bold">자치구별 배분 결과</p>
                  <p className="text-[11px] text-[#aaa]">기존 설치 대수와 신규 설치 대수 비교</p>
                </div>
                <div className="rounded-lg bg-black px-3 py-2.5">
                  <Scale aria-hidden="true" className="size-4" />
                  <p className="mt-1 text-[13px] font-bold">정책별 비교</p>
                  <p className="text-[11px] text-[#aaa]">6가지 배분 전략 및 형평성 분석</p>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-[#aaa]">
                {allocation
                  ? `지도는 ${allocation.strategy} 결과(신규 배분 대수)로 칠했습니다. 오른쪽 지표를 누르면 기준을 바꿀 수 있습니다.`
                  : "지도는 2025년 CCTV 설치 현황이며, 아직 배분 결과가 아닙니다."}
              </p>
            </div>
            <p className={`mt-2 ${mutedClass}`}>
              구에 마우스를 올리면 이름과 대수가 보이고, 지도를 누르면 새 탭에서 크게 볼 수 있습니다.
            </p>
          </TabsContent>
          <TabsContent value="correlation">
            {analysis.kind === "ready" ? (
              <CorrelationPanel tabs={analysis.data.correlation_tabs} />
            ) : (
              <AnalysisStatusMessage status={analysis} />
            )}
          </TabsContent>
          <TabsContent value="heatmap">
            {analysis.kind === "ready" ? (
              <HeatmapPanel heatmaps={analysis.data.heatmaps} />
            ) : (
              <AnalysisStatusMessage status={analysis} />
            )}
          </TabsContent>
        </Tabs>

        <SubTitle>서울 CCTV 배분에서 AI 의사결정 에이전트까지</SubTitle>
        <ol className={boxClass}>
          {AGENT_LEVELS.map((level, index) => (
            <li key={level.title}>
              {index > 0 && (
                <p aria-hidden="true" className="py-1 text-center text-[13px] text-muted-foreground">
                  ↓
                </p>
              )}
              <div className="flex items-center gap-4">
                {index === 0 ? (
                  <Image
                    alt=""
                    className="size-[72px] flex-none rounded-xl object-cover"
                    height={941}
                    src="/cctv-hero.png"
                    width={1672}
                  />
                ) : (
                  <span className="grid size-[72px] flex-none place-items-center rounded-xl bg-[#ececee] dark:bg-[#2a2d40]">
                    <Bot aria-hidden="true" className="size-8" />
                  </span>
                )}
                <div>
                  <p className="text-[14px] font-bold">{level.title}</p>
                  <p className={mutedClass}>{level.patterns}</p>
                  <p className="text-[13px]">{level.detail}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className={`mt-3 leading-[1.6] ${mutedClass}`}>
          &quot;2027년에 CCTV 1,000대를 구별로 10~150대씩, 치안 수요에 맞춰 배분해 줘.&quot; 향후 LLM을
          연결해 AI 에이전트로 확장하면 Builder가 요청 조건을 묶고, Strategy가 배분안을 계산하고,
          Handler가 제약조건을 검증한 뒤 Folium 지도에 결과를 표시할 수 있습니다.
        </p>
      </div>
    </section>
  );
}
