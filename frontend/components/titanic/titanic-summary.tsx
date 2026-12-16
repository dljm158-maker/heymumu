"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { apiUrl } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { FeatureTable } from "@/components/titanic/feature-table";

// ── 백엔드 POST로 전송하는 단계별 통계 ──
export const STEP_STATS = [
  { step: "1. 데이터 탐색", label: "학습 데이터", value: "891명" },
  { step: "2. 전처리", label: "테스트 데이터", value: "418명" },
  { step: "3. 모델 학습", label: "학습 데이터 생존자", value: "342명" },
  { step: "4. 생존 예측", label: "학습 데이터 생존율", value: "38.4%" },
];

// GET /titanic 응답 항목 — STEP_STATS의 4개 칸과 같은 순서
const SUMMARY_KEYS = [
  "training_count",
  "test_count",
  "survivor_count",
  "survival_rate",
] as const;
type TitanicSummary = Record<(typeof SUMMARY_KEYS)[number], number>;

export const TITANIC_API_URL = apiUrl("/titanic");
// STEP_STATS 칸 순서대로 누르면 이동할 페이지. 없는 칸은 누를 수 없다.
const STEP_PAGE_PATHS: readonly (string | undefined)[] = [
  "/titanic/train",
  "/titanic/test",
  "/titanic/survivors",
];

export const boxClass = "rounded-2xl border border-[#dcdcdc] p-5 dark:border-[#4a4e66]";
export const mutedClass = "text-[13px] text-[#777] dark:text-muted-foreground";
export const errorClass = "mt-2.5 text-[13px] font-[650]";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

// SUMMARY_KEYS의 4개 항목이 모두 유한한 숫자인지 확인한다.
function isTitanicSummary(body: unknown): body is TitanicSummary {
  return (
    typeof body === "object" &&
    body !== null &&
    "training_count" in body &&
    isFiniteNumber(body.training_count) &&
    "test_count" in body &&
    isFiniteNumber(body.test_count) &&
    "survivor_count" in body &&
    isFiniteNumber(body.survivor_count) &&
    "survival_rate" in body &&
    isFiniteNumber(body.survival_rate)
  );
}

// 타이타닉 제목 헤더. 이미 h1이 있는 화면에서는 as="h2"로 쓴다.
export function TitanicHeader({ as: Heading = "h1" }: { as?: "h1" | "h2" }) {
  return (
    <header className="mb-6 flex flex-wrap items-center gap-3.5 border-b border-[#e2e2e2] pb-5 dark:border-[#353850]">
      <Image
        alt=""
        className="h-auto w-14 flex-none mix-blend-multiply dark:mix-blend-screen dark:invert"
        height={197}
        src="/titanic.png"
        width={256}
      />
      <div className="min-w-[180px] flex-1">
        <Heading className="text-[24px] font-[750]" id="titanic-title">
          타이타닉 생존자 예측
        </Heading>
        <p className={`mt-1 ${mutedClass}`}>Titanic · Machine Learning Project</p>
      </div>
      <Badge className="h-auto flex-none rounded-full px-3.5 py-1.5 text-[12px] font-normal" variant="secondary">
        실습 프로젝트 01
      </Badge>
    </header>
  );
}

// 타이타닉 제목 헤더와 단계별 통계 4칸. 메인(/titanic)과 학습 데이터 목록(/titanic/train)이 함께 쓴다.
export function TitanicSummaryBanner() {
  const [stepValues, setStepValues] = useState<string[] | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(TITANIC_API_URL, { method: "GET", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || !isTitanicSummary(body)) {
          setLoadError(
            `단계별 통계를 백엔드에서 불러오지 못했습니다. (HTTP ${response.status})`,
          );
          return;
        }
        // 생존율은 퍼센트(%), 나머지는 명 단위를 붙여 표시한다.
        setStepValues(
          SUMMARY_KEYS.map((key) =>
            key === "survival_rate" ? `${body[key]}%` : `${body[key].toLocaleString()}명`,
          ),
        );
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("백엔드에 연결할 수 없어 단계별 통계를 불러오지 못했습니다.");
      });
    return () => controller.abort();
  }, []);

  return (
    <>
      <TitanicHeader />

      <h2 className="mb-4 scroll-mt-[142px] text-[20px] font-[750]" id="titanic-explore">
        01 데이터 탐색
      </h2>
      <div className="mb-5 grid grid-cols-4 gap-3 max-[760px]:grid-cols-2">
        {STEP_STATS.map((stat, index) => {
          const content = (
            <>
              <p className={mutedClass}>{stat.label}</p>
              <p className="mt-1 text-[22px] font-[750]">
                {stepValues ? stepValues[index] : loadError ? "-" : "불러오는 중..."}
              </p>
            </>
          );
          const pagePath = STEP_PAGE_PATHS[index];
          return (
            <div key={stat.step}>
              {/* 학습·테스트 데이터 칸을 누르면 각 목록 페이지로 이동한다. 마우스를 올리면 헤더 로고와 같은 효과를 준다. */}
              {pagePath ? (
                <Link
                  className={`${boxClass} block transition-[transform,filter] duration-150 hover:scale-105 hover:brightness-[1.08] hover:drop-shadow-[0_2px_4px_rgb(0_0_0/20%)]`}
                  href={pagePath}
                >
                  {content}
                </Link>
              ) : (
                <div className={boxClass}>{content}</div>
              )}
            </div>
          );
        })}
      </div>
      {loadError && (
        <p className={errorClass} role="alert">
          {loadError}
        </p>
      )}

      <FeatureTable />
    </>
  );
}
