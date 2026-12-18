"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Image from "next/image";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { Bot, ChartColumn, RotateCcw, Scale, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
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

const NUMBER_FIELDS: { key: Exclude<keyof SimulationSettings, "strategy">; label: string }[] = [
  { key: "target_year", label: "배분 연도" },
  { key: "total_cctv", label: "신규 설치 목표(대)" },
  { key: "minimum_per_district", label: "자치구별 최소(대)" },
  { key: "maximum_per_district", label: "자치구별 최대(대)" },
];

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

// 시뮬레이션 카드 제목 아래 세 칸. 배분 계산을 연결하기 전까지 고정된 값을 보여 준다.
const SIMULATION_STATS = [
  { label: "분석 대상", value: "25개 구" },
  { label: "신규 설치 목표", value: "1,000대" },
  { label: "배분 전략", value: `${STRATEGY_OPTIONS.length}종` },
];

// 백엔드 cctv_controller.py의 POST /seoul/allocation-check 응답 (AllocationCheckResult와 같은 키)
type AllocationCheckResult = { is_valid: boolean; message: string };

type CheckStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "passed"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "failed" };

function isAllocationCheckResult(value: unknown): value is AllocationCheckResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "is_valid" in value &&
    typeof value.is_valid === "boolean" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

// 빈 칸은 null로 보내 백엔드가 "입력해 주세요"로 알려 주게 한다.
function toNumberOrNull(value: string): number | null {
  return value.trim() === "" ? null : Number(value);
}

// 입력값을 백엔드로 보내 검사 결과를 받는다. 배분 계산은 하지 않는다.
async function checkAllocationConditions(settings: SimulationSettings): Promise<CheckStatus> {
  try {
    const response = await fetch(apiUrl("/seoul/allocation-check"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_year: toNumberOrNull(settings.target_year),
        total_cctv: toNumberOrNull(settings.total_cctv),
        minimum_per_district: toNumberOrNull(settings.minimum_per_district),
        maximum_per_district: toNumberOrNull(settings.maximum_per_district),
        strategy: settings.strategy,
      }),
    });
    const body: unknown = await response.json();
    if (response.status === 400 && hasErrorDetail(body)) {
      return { kind: "invalid", message: body.detail };
    }
    if (response.ok && isAllocationCheckResult(body) && body.is_valid) {
      return { kind: "passed", message: body.message };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}

// 조건 확인 결과를 쉬운 문구로 보여 준다. 여러 오류는 줄마다 하나씩 나온다.
function CheckMessage({ status }: { status: CheckStatus }) {
  if (status.kind === "idle") {
    return null;
  }
  const view = {
    checking: { className: "border-[#d0d7de] bg-[#f6f8fa] text-[#444]", title: "확인 중입니다…", body: "" },
    passed: { className: "border-[#b7dfc9] bg-[#eefaf3] text-[#1f6f5c]", title: "통과", body: "" },
    invalid: { className: "border-[#f1c0c0] bg-[#fff4f4] text-[#b42318]", title: "입력 오류가 있어요", body: "" },
    failed: {
      className: "border-[#f1c0c0] bg-[#fff4f4] text-[#b42318]",
      title: "서버에 연결하지 못했어요",
      body: "백엔드 서버가 켜져 있는지 확인한 뒤 다시 눌러 주세요.",
    },
  }[status.kind];
  const body = status.kind === "passed" || status.kind === "invalid" ? status.message : view.body;
  return (
    <div aria-live="polite" className={`mt-3 rounded-lg border px-3 py-2 text-[13px] ${view.className}`} role="status">
      <p className="font-bold">{view.title}</p>
      {body && <p className="mt-0.5 whitespace-pre-line">{body}</p>}
    </div>
  );
}

// 09 Folium 지도 시각화
// districtMap: 서버에서 데이터를 읽어 만든 서울 구별 지도 (cctv-view.tsx에서 넘겨준다)
export function FoliumSection({ districtMap }: { districtMap: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [checkStatus, setCheckStatus] = useState<CheckStatus>({ kind: "idle" });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCheckStatus({ kind: "checking" });
    setCheckStatus(await checkAllocationConditions(settings));
  }

  function handleReset() {
    setSettings(DEFAULT_SETTINGS);
    setCheckStatus({ kind: "idle" });
  }

  return (
    <section aria-labelledby="cctv-folium">
      <SectionTitle id="cctv-folium">09 Folium 지도 시각화</SectionTitle>
      <div className="mx-auto max-w-[720px]">
        <form className={boxClass} onSubmit={handleSubmit}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[14px] font-bold">
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              시뮬레이션 설정
            </h3>
            <Badge className="font-normal" variant="secondary">
              입력 예시
            </Badge>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 max-[480px]:grid-cols-1">
            {NUMBER_FIELDS.map((field) => (
              <div className="flex flex-col gap-1.5" key={field.key}>
                <Label className="text-[12px]" htmlFor={`cctv-${field.key}`}>
                  {field.label}
                </Label>
                <Input
                  id={`cctv-${field.key}`}
                  inputMode="numeric"
                  onChange={(event) => setSettings({ ...settings, [field.key]: event.target.value })}
                  type="number"
                  value={settings[field.key]}
                />
              </div>
            ))}
            <div className="col-span-2 flex flex-col gap-1.5 max-[480px]:col-span-1">
              <Label className="text-[12px]" htmlFor="cctv-strategy-select">
                배분 전략
              </Label>
              <NativeSelect
                className="w-full"
                id="cctv-strategy-select"
                onChange={(event) => setSettings({ ...settings, strategy: event.target.value })}
                value={settings.strategy}
              >
                {STRATEGY_OPTIONS.map((option) => (
                  <NativeSelectOption key={option} value={option}>
                    {option}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${borderClass}`}>
            <p className={mutedClass}>서울 25개 구 · 입력값만 확인하며 아래 지도는 바뀌지 않습니다.</p>
            <div className="flex gap-2">
              <Button onClick={handleReset} type="button" variant="outline">
                <RotateCcw aria-hidden="true" />
                초기화
              </Button>
              <Button
                className="bg-[#1f6f5c] text-white hover:bg-[#1f6f5c]/90"
                disabled={checkStatus.kind === "checking"}
                type="submit"
              >
                조건 확인
              </Button>
            </div>
          </div>
          <CheckMessage status={checkStatus} />
        </form>

        {/* /cctv/map의 "돌아가기" 버튼이 /cctv#cctv-folium-map 으로 이 카드를 가리킨다. 위쪽 고정 머리글에 가리지 않게 여백을 둔다. */}
        <div className={`mt-4 scroll-mt-[150px] ${darkPanelClass} max-[480px]:p-3`} id="cctv-folium-map">
          <h3 className="text-[16px] font-bold">2027 서울시 CCTV 배분 시뮬레이션</h3>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {SIMULATION_STATS.map((item) => (
              <div className="rounded-lg bg-black px-3 py-2 max-[480px]:px-2" key={item.label}>
                <dt className="text-[11px] text-[#aaa]">{item.label}</dt>
                <dd className="text-[16px] font-bold max-[480px]:text-[14px]">{item.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-3">{districtMap}</div>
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
            지도는 2025년 CCTV 설치 현황이며, 실제 배분 결과가 아닙니다.
          </p>
        </div>
        <p className={`mt-2 ${mutedClass}`}>
          구에 마우스를 올리면 이름과 대수가 보이고, 지도를 누르면 새 탭에서 크게 볼 수 있습니다.
        </p>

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
