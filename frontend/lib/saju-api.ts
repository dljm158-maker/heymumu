import { apiUrl, hasErrorDetail } from "@/lib/api";

// 사주 서버 persona/model/saju_model.py의 응답 모델과 같은 구조
export type SajuElement = "wood" | "fire" | "earth" | "metal" | "water";

export type PillarCharacter = { korean: string; hanja: string; element: SajuElement };

export type Pillar = { stem: PillarCharacter; branch: PillarCharacter };

export type SajuResult = {
  birth_date: string;
  lunar_date: { year: number; month: number; day: number; is_leap_month: boolean };
  year_pillar: Pillar;
  month_pillar: Pillar;
  day_pillar: Pillar;
  solar_term_notice: {
    term_name: string;
    changes_at: string;
    previous_year_pillar: Pillar;
    previous_month_pillar: Pillar;
  } | null;
};

function isSajuResult(body: unknown): body is SajuResult {
  return (
    typeof body === "object" &&
    body !== null &&
    ["lunar_date", "year_pillar", "month_pillar", "day_pillar", "solar_term_notice"].every((key) => key in body)
  );
}

export async function getSajuPillars(birthDate: string): Promise<SajuResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/saju/pillars"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ birth_date: birthDate }),
    });
  } catch {
    throw new Error("사주 서버에 연결할 수 없습니다. 잠시 뒤 다시 시도해 주세요.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(hasErrorDetail(body) ? body.detail : `사주 서버가 응답하지 않습니다. (HTTP ${response.status})`);
  }
  if (!isSajuResult(body)) throw new Error("사주 서버의 응답을 읽을 수 없습니다.");
  return body;
}
