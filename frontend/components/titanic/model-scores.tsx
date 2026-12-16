"use client";

import { useEffect, useState } from "react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorClass, mutedClass } from "@/components/titanic/titanic-summary";

const MODELS_API_URL = apiUrl("/titanic/models");

// 칸마다 테두리를 그린다. 바깥 테두리는 표를 감싼 상자가 맡는다.
const cellClass =
  "border-r border-[#dcdcdc] px-4 py-2.5 last:border-r-0 max-[480px]:px-2 max-[480px]:text-[12px] max-[480px]:whitespace-normal dark:border-[#4a4e66]";
const rowClass = "border-[#dcdcdc] dark:border-[#4a4e66]";

// GET /titanic/models 응답 (백엔드 ModelScore, ModelScoreList와 같은 모양)
type ModelScore = { model_name: string; accuracy_rate: number };
type ModelScoreList = { models: ModelScore[] };

function isModelScore(value: unknown): value is ModelScore {
  return (
    typeof value === "object" &&
    value !== null &&
    "model_name" in value &&
    typeof value.model_name === "string" &&
    "accuracy_rate" in value &&
    typeof value.accuracy_rate === "number"
  );
}

function isModelScoreList(value: unknown): value is ModelScoreList {
  return (
    typeof value === "object" &&
    value !== null &&
    "models" in value &&
    Array.isArray(value.models) &&
    value.models.every(isModelScore)
  );
}

// 점수 API를 만들기 전에 화면에 적어 두었던 예시 숫자(%). 측정한 값이 아니다.
const EXAMPLE_RATES: Partial<Record<string, number>> = {
  KNN: 75,
  RandomForest: 82,
  LogisticRegression: 79,
  DecisionTree: 77,
};

// 알고리즘별 정확도 표. 점수는 백엔드가 계산해 높은 순서로 보내 준다.
// showExample: 예전 예시 숫자를 함께 보여 주는 세 칸 표로 바꾼다.
export function ModelScores({ showExample = false }: { showExample?: boolean }) {
  const [models, setModels] = useState<ModelScore[] | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(MODELS_API_URL, { method: "GET", signal: controller.signal })
      .then(async (response) => {
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || !isModelScoreList(body)) {
          setLoadError(
            hasErrorDetail(body)
              ? body.detail
              : `알고리즘 점수를 불러오지 못했습니다. (HTTP ${response.status})`,
          );
          return;
        }
        setModels(body.models);
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("백엔드에 연결할 수 없어 알고리즘 점수를 불러오지 못했습니다.");
      });
    return () => controller.abort();
  }, []);

  if (loadError) {
    return (
      <p className={errorClass} role="alert">
        {loadError}
      </p>
    );
  }
  if (!models) {
    return <p className={`mt-6 ${mutedClass}`}>점수를 계산하는 중입니다...</p>;
  }

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-[#dcdcdc] dark:border-[#4a4e66]">
      <Table className="text-[14px]">
        <TableHeader className="bg-[#f3f3f5] dark:bg-[#272a3b]">
          <TableRow className={`${rowClass} hover:bg-transparent`}>
            <TableHead className={`${cellClass} text-center font-bold`}>알고리즘</TableHead>
            {showExample && (
              <TableHead className={`${cellClass} text-center font-bold`}>바꾸기 전 (예시)</TableHead>
            )}
            <TableHead className={`${cellClass} text-center font-bold`}>
              {showExample ? "지금 (실제)" : "정확도"}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {models.map((model) => (
            <TableRow className={rowClass} key={model.model_name}>
              <TableCell className={cellClass}>{model.model_name}</TableCell>
              {showExample && (
                <TableCell className={`${cellClass} tabular-nums`}>
                  {model.model_name in EXAMPLE_RATES ? `${EXAMPLE_RATES[model.model_name]}%` : "없음"}
                </TableCell>
              )}
              <TableCell className={`${cellClass} font-bold tabular-nums`}>
                {model.accuracy_rate.toFixed(1)}%
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
