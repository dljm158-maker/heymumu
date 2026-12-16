"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { boxClass, errorClass, mutedClass } from "@/components/titanic/titanic-summary";

const PREDICT_API_URL = apiUrl("/predict");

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
// POST /predict 요청과 응답 (백엔드 SurvivalRequest, SurvivalPrediction과 같은 모양)
type SurvivalRequest = { sex: Sex; age: number; pclass: Pclass };
type SurvivalPrediction = { survived: boolean; model_name: string };
type Outcome =
  | { passenger: SurvivalRequest; prediction: SurvivalPrediction }
  | { error: string };

const DEFAULT_PASSENGER: SurvivalRequest = { sex: "female", age: 25, pclass: 1 };
const MAX_AGE = 120;

// 선택 상자 값이 정해진 선택지에 있을 때만 그 값을 돌려준다.
function parseSex(value: string): Sex | undefined {
  return SEX_OPTIONS.find((option) => option.value === value)?.value;
}

function parsePclass(value: string): Pclass | undefined {
  return PCLASS_OPTIONS.find((option) => String(option.value) === value)?.value;
}

function isSurvivalPrediction(value: unknown): value is SurvivalPrediction {
  return (
    typeof value === "object" &&
    value !== null &&
    "survived" in value &&
    typeof value.survived === "boolean" &&
    "model_name" in value &&
    typeof value.model_name === "string"
  );
}

// 예측은 백엔드의 학습된 모델이 한다. 요청이 취소되면 null을 돌려준다.
async function requestPrediction(
  passenger: SurvivalRequest,
  signal?: AbortSignal,
): Promise<Outcome | null> {
  try {
    const response = await fetch(PREDICT_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(passenger),
      signal,
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok || !isSurvivalPrediction(body)) {
      return {
        error: hasErrorDetail(body)
          ? body.detail
          : `생존 예측을 하지 못했습니다. (HTTP ${response.status})`,
      };
    }
    return { passenger, prediction: body };
  } catch {
    if (signal?.aborted) return null;
    return { error: "백엔드에 연결할 수 없어 생존 예측을 하지 못했습니다." };
  }
}

function describe({ sex, age, pclass }: SurvivalRequest): string {
  const sexLabel = SEX_OPTIONS.find((option) => option.value === sex)?.label;
  return `${sexLabel} · ${age}세 · ${pclass}등석`;
}

const formLabelClass = "mb-1.5 text-[13px] leading-normal font-normal text-[#777] dark:text-muted-foreground";
const fieldClass =
  "mb-4 h-[46px] rounded-xl border-[#dcdcdc] bg-white px-3.5 text-[15px] md:text-[15px] dark:border-[#4a4e66] dark:bg-[#15161f]";
const selectClass =
  "mb-4 w-full [&_select]:h-[46px] [&_select]:rounded-xl [&_select]:border-[#dcdcdc] [&_select]:bg-white [&_select]:pr-9 [&_select]:pl-3.5 [&_select]:text-[15px] dark:[&_select]:border-[#4a4e66] dark:[&_select]:bg-[#15161f]";

// 성별·나이·객실 등급을 넣고 버튼을 누르면 그 값에 맞는 생존 예측을 보여 준다.
export function SurvivalPredictor() {
  const [sex, setSex] = useState<Sex>(DEFAULT_PASSENGER.sex);
  const [ageText, setAgeText] = useState(String(DEFAULT_PASSENGER.age));
  const [pclass, setPclass] = useState<Pclass>(DEFAULT_PASSENGER.pclass);
  const [ageError, setAgeError] = useState("");
  const [isPredicting, setIsPredicting] = useState(true);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // 처음 화면에는 기본값(여성·25세·1등석)의 예측 결과를 보여 준다.
  useEffect(() => {
    const controller = new AbortController();
    void requestPrediction(DEFAULT_PASSENGER, controller.signal).then((next) => {
      if (!next) return;
      setOutcome(next);
      setIsPredicting(false);
    });
    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const age = Number(ageText);
    if (ageText.trim() === "" || !Number.isFinite(age) || age < 0 || age > MAX_AGE) {
      setAgeError(`나이는 0에서 ${MAX_AGE} 사이의 숫자로 입력해 주세요.`);
      return;
    }
    setAgeError("");
    setIsPredicting(true);
    setOutcome(await requestPrediction({ sex, age, pclass }));
    setIsPredicting(false);
  }

  return (
    <>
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
          className="h-12 rounded-[14px] text-[15px] font-[650]"
          disabled={isPredicting}
          type="submit"
        >
          {isPredicting ? "예측하는 중..." : "생존 예측하기"}
        </Button>
        {ageError && (
          <p className={errorClass} role="alert">
            {ageError}
          </p>
        )}
      </form>

      <div aria-live="polite" className={`${boxClass} mt-4 text-center`}>
        {isPredicting || !outcome ? (
          <p className={mutedClass}>예측하는 중입니다...</p>
        ) : "error" in outcome ? (
          <p className="text-[13px] font-[650]">{outcome.error}</p>
        ) : (
          <>
            <p className={mutedClass}>예측 결과 · {describe(outcome.passenger)}</p>
            <p className="mt-1.5 text-[30px] font-[750]">
              {outcome.prediction.survived ? "생존" : "사망"}
            </p>
            <p className={`mt-1.5 ${mutedClass}`}>{outcome.prediction.model_name} 모델이 예측했습니다.</p>
          </>
        )}
      </div>
    </>
  );
}
