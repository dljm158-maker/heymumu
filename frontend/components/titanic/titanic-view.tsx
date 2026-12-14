"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { PageContainer } from "@/components/site/page-container";
import {
  STEP_STATS,
  TITANIC_API_URL,
  TitanicSummaryBanner,
  boxClass,
  errorClass,
  mutedClass,
} from "@/components/titanic/titanic-summary";

const MODEL_ACCURACIES = [
  { name: "Logistic Regression", percent: 79 },
  { name: "Decision Tree", percent: 77 },
  { name: "Random Forest", percent: 82 },
  { name: "KNN", percent: 75 },
];

const SEX_OPTIONS = [
  { value: "female", label: "여성" },
  { value: "male", label: "남성" },
] as const;

const PCLASS_OPTIONS = [
  { value: 1, label: "1등석" },
  { value: 2, label: "2등석" },
  { value: 3, label: "3등석" },
] as const;

type Sex = (typeof SEX_OPTIONS)[number]["value"];
type Pclass = (typeof PCLASS_OPTIONS)[number]["value"];
type Passenger = { sex: Sex; age: number; pclass: Pclass };
type Prediction = "생존" | "사망";
const DEFAULT_PASSENGER: Passenger = { sex: "female", age: 25, pclass: 1 };
const MAX_AGE = 120;

// 선택 상자 값이 정해진 선택지에 있을 때만 그 값을 돌려준다.
function parseSex(value: string): Sex | undefined {
  return SEX_OPTIONS.find((option) => option.value === value)?.value;
}

function parsePclass(value: string): Pclass | undefined {
  return PCLASS_OPTIONS.find((option) => String(option.value) === value)?.value;
}

// TODO: 백엔드 API로 교체 — 지금은 백엔드 연결 전 임시 규칙이다.
function predictSurvival({ sex, age, pclass }: Passenger): Prediction {
  if (sex === "female" && pclass <= 2) return "생존";
  if (age <= 12) return "생존";
  return "사망";
}

const formLabelClass = "mb-1.5 text-[13px] leading-normal font-normal text-[#777] dark:text-muted-foreground";
const fieldClass =
  "mb-4 h-[46px] rounded-xl border-[#dcdcdc] bg-white px-3.5 text-[15px] md:text-[15px] dark:border-[#4a4e66] dark:bg-[#15161f]";
const selectClass =
  "mb-4 w-full [&_select]:h-[46px] [&_select]:rounded-xl [&_select]:border-[#dcdcdc] [&_select]:bg-white [&_select]:pr-9 [&_select]:pl-3.5 [&_select]:text-[15px] dark:[&_select]:border-[#4a4e66] dark:[&_select]:bg-[#15161f]";

export function TitanicView() {
  const [sex, setSex] = useState<Sex>(DEFAULT_PASSENGER.sex);
  const [ageText, setAgeText] = useState(String(DEFAULT_PASSENGER.age));
  const [pclass, setPclass] = useState<Pclass>(DEFAULT_PASSENGER.pclass);
  const [prediction, setPrediction] = useState<Prediction>(() =>
    predictSurvival(DEFAULT_PASSENGER),
  );
  const [errorMessage, setErrorMessage] = useState("");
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const age = Number(ageText);
    if (ageText.trim() === "" || !Number.isFinite(age) || age < 0 || age > MAX_AGE) {
      setErrorMessage(`나이는 0에서 ${MAX_AGE} 사이의 숫자로 입력해 주세요.`);
      return;
    }
    setErrorMessage("");
    setPrediction(predictSurvival({ sex, age, pclass }));
  }

  return (
    <PageContainer className="gap-6">
      <Image
        alt="밤바다에서 침몰하는 타이타닉호 그림"
        className="block h-[min(42vh,360px)] w-[min(100%,800px)] self-center rounded-[20px] object-cover"
        height={519}
        priority
        src="/titanic-hero.png"
        width={1026}
      />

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

        <div className="grid grid-cols-2 gap-5 max-[760px]:grid-cols-1">
          <section aria-labelledby="titanic-models" className={boxClass}>
            <h2 className="mb-1 text-[20px] font-[750]" id="titanic-models">
              알고리즘 성능 비교
            </h2>
            <p className={mutedClass}>정확도 · 예시 데이터</p>
            <ul className="mt-6 grid gap-5">
              {MODEL_ACCURACIES.map((model) => (
                <li key={model.name}>
                  <Progress
                    className="gap-x-3 gap-y-2 [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-[#4a4a4a] dark:[&_[data-slot=progress-indicator]]:bg-[#c9ccda] [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-track]]:bg-[#e5e5e5] dark:[&_[data-slot=progress-track]]:bg-[#353850]"
                    value={model.percent}
                  >
                    <ProgressLabel className="text-[14px] font-normal">{model.name}</ProgressLabel>
                    <ProgressValue className="text-[14px] text-inherit" />
                  </Progress>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="titanic-predict" className={boxClass}>
            <h2 className="mb-1 text-[20px] font-[750]" id="titanic-predict">
              나의 생존 가능성 예측
            </h2>
            <p className={mutedClass}>내가 타이타닉에 탑승했다면?</p>
            <form className="mt-[18px] flex flex-col" noValidate onSubmit={handleSubmit}>
              <Label className={formLabelClass} htmlFor="titanic-sex">
                성별
              </Label>
              <NativeSelect
                className={selectClass}
                id="titanic-sex"
                onChange={(event) => {
                  const next = parseSex(event.target.value);
                  if (next) setSex(next);
                }}
                value={sex}
              >
                {SEX_OPTIONS.map((option) => (
                  <NativeSelectOption key={option.value} value={option.value}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <Label className={formLabelClass} htmlFor="titanic-age">
                나이
              </Label>
              <Input
                className={fieldClass}
                id="titanic-age"
                inputMode="numeric"
                max={MAX_AGE}
                min={0}
                onChange={(event) => setAgeText(event.target.value)}
                type="number"
                value={ageText}
              />

              <Label className={formLabelClass} htmlFor="titanic-pclass">
                객실 등급
              </Label>
              <NativeSelect
                className={selectClass}
                id="titanic-pclass"
                onChange={(event) => {
                  const next = parsePclass(event.target.value);
                  if (next) setPclass(next);
                }}
                value={pclass}
              >
                {PCLASS_OPTIONS.map((option) => (
                  <NativeSelectOption key={option.value} value={option.value}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>

              <Button
                className="h-12 rounded-[14px] bg-[#3f3f3f] text-[15px] font-[650] text-white hover:bg-[#2b2b2b] dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
                type="submit"
              >
                생존 예측하기
              </Button>
              {errorMessage && (
                <p className={errorClass} role="alert">
                  {errorMessage}
                </p>
              )}
            </form>

            <div aria-live="polite" className={`${boxClass} mt-4 text-center`}>
              <p className={mutedClass}>예측 결과 예시</p>
              <p className="mt-1.5 text-[30px] font-[750]">{prediction}</p>
            </div>
          </section>
        </div>
      </Card>
    </PageContainer>
  );
}
