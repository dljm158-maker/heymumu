"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Card } from "@/components/ui/card";
import { PageContainer, PageContent } from "@/components/site/page-container";
import { PageToc } from "@/components/site/page-toc";
import type { TocGroup } from "@/components/site/page-toc";
import { ModelScores } from "@/components/titanic/model-scores";
import { SurvivalPredictor } from "@/components/titanic/survival-predictor";
import {
  STEP_STATS,
  TITANIC_API_URL,
  TitanicSummaryBanner,
  boxClass,
  errorClass,
  mutedClass,
} from "@/components/titanic/titanic-summary";

const TOC_GROUPS: TocGroup[] = [
  {
    title: "데이터 준비",
    items: [
      { id: "titanic-explore", label: "데이터 탐색" },
      { id: "preprocess-title", label: "데이터 진단 및 전처리" },
      { id: "preprocess-result-title", label: "전처리 결과", pendingNote: "적용 후" },
    ],
  },
  {
    title: "모델 학습과 예측",
    items: [
      { id: "titanic-models", label: "모델 학습" },
      { id: "titanic-predict", label: "생존 예측" },
    ],
  },
];

export function TitanicView() {
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(TITANIC_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step_stats: STEP_STATS }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        const received =
          typeof body === "object" && body !== null && "received" in body
            ? body.received
            : undefined;
        if (!response.ok || received !== STEP_STATS.length) {
          setSendError(
            `단계별 통계를 백엔드에 전달하지 못했습니다. (HTTP ${response.status})`,
          );
          return;
        }
        setSendError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSendError("백엔드에 연결할 수 없어 단계별 통계를 전달하지 못했습니다.");
      });
    return () => controller.abort();
  }, []);

  return (
    <PageContainer>
      <PageContent className="flex max-w-[960px] flex-col gap-4">
        <Image
          alt="밤바다에서 침몰하는 타이타닉호 그림"
          className="block h-[min(42vh,360px)] w-full rounded-[20px] object-cover"
          height={519}
          priority
          src="/titanic-hero.png"
          width={1026}
        />

        <PageToc groups={TOC_GROUPS} />

        <Card
          aria-labelledby="titanic-title"
          className="gap-0 overflow-visible rounded-[20px] border border-[#e2e2e2] p-8 text-[16px] text-[#2b2b2b] shadow-[0_2px_10px_rgb(0_0_0/4%)] ring-0 dark:border-[#353850] dark:text-foreground max-[760px]:p-5"
          role="region"
        >
          <TitanicSummaryBanner />
          {sendError && (
            <p className={errorClass} role="alert">
              {sendError}
            </p>
          )}

          <div className="mt-7 grid grid-cols-2 gap-5 border-t border-[#e2e2e2] pt-7 dark:border-[#353850] max-[760px]:grid-cols-1">
            <section aria-labelledby="titanic-models" className={boxClass}>
              <h2 className="mb-1 scroll-mt-[142px] text-[20px] font-[750]" id="titanic-models">
                04 모델 학습
              </h2>
              <p className={mutedClass}>알고리즘 성능 비교 · 학습 데이터 5겹 교차검증 정확도</p>
              <ModelScores />
            </section>

            <section aria-labelledby="titanic-predict" className={boxClass}>
              <h2 className="mb-1 scroll-mt-[142px] text-[20px] font-[750]" id="titanic-predict">
                05 생존 예측
              </h2>
              <p className={mutedClass}>나의 생존 가능성 예측 · 내가 타이타닉에 탑승했다면?</p>
              <SurvivalPredictor />
            </section>
          </div>
        </Card>
      </PageContent>
    </PageContainer>
  );
}
