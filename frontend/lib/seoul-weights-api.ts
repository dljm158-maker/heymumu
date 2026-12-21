import { apiUrl, hasErrorDetail } from "@/lib/api";
import type { MetricKey } from "@/lib/cctv-map-data";

// POST /seoul/weights 의 요청·응답 모양 (backend/spokes/seoul/model/weight_request.py와 키가 같다)
export type WeightRequest = Record<`${MetricKey}_weight`, number>;

export type WeightResult = WeightRequest & {
  weight_total: number;
  message: string;
};

export type WeightSendStatus =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "failed" };

function isWeightResult(value: unknown): value is WeightResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "weight_total" in value &&
    typeof value.weight_total === "number" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

// 지표별 비중을 백엔드로 보낸다. 백엔드가 실패를 돌려주면 성공으로 바꾸지 않는다.
export async function sendWeights(request: WeightRequest): Promise<WeightSendStatus> {
  try {
    const response = await fetch(apiUrl("/seoul/weights"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body: unknown = await response.json();
    if (response.status === 400 && hasErrorDetail(body)) {
      return { kind: "invalid", message: body.detail };
    }
    if (response.ok && isWeightResult(body)) {
      return { kind: "sent", message: body.message };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
