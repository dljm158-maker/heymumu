import { apiUrl, hasErrorDetail } from "@/lib/api";

// POST /seoul/allocation-optimization 의 요청·응답 모양 (seoul_controller.py → SeoulService)
// (backend/spokes/seoul/model/allocation_request.py, allocation_result.py와 키가 같다)
export type AllocationRequest = {
  target_year: number | null;
  total_cctv: number | null;
  minimum_per_district: number | null;
  maximum_per_district: number | null;
  strategy: string;
};

export type DistrictAllocation = {
  district: string;
  existing_cctv: number;
  new_cctv: number;
  after_cctv: number;
};

export type AllocationResult = {
  target_year: number;
  strategy: string;
  total_cctv: number;
  maximum_per_district: number;
  districts: DistrictAllocation[];
  message: string;
};

export type AllocationStatus =
  | { kind: "idle" }
  | { kind: "allocating" }
  | { kind: "allocated"; result: AllocationResult }
  | { kind: "invalid"; message: string }
  | { kind: "failed" };

function isAllocationResult(value: unknown): value is AllocationResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "districts" in value &&
    Array.isArray(value.districts) &&
    "maximum_per_district" in value &&
    typeof value.maximum_per_district === "number" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

// 배분 조건을 백엔드로 보내 25개 구 배분 결과를 받는다. 백엔드가 실패를 돌려주면 성공으로 바꾸지 않는다.
export async function requestAllocation(request: AllocationRequest): Promise<AllocationStatus> {
  try {
    const response = await fetch(apiUrl("/seoul/allocation-optimization"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    const body: unknown = await response.json();
    if (response.status === 400 && hasErrorDetail(body)) {
      return { kind: "invalid", message: body.detail };
    }
    if (response.ok && isAllocationResult(body)) {
      return { kind: "allocated", result: body };
    }
    return { kind: "failed" };
  } catch {
    return { kind: "failed" };
  }
}
