import { MemberApiError, requestJson } from "@/lib/member-api";

// 백엔드 game_report_schema.py의 GameReport와 같은 키. report_date는 "2026-12-23" 모양이다.
export type GameReport = { report_date: string; body: string };

function isReport(value: unknown): value is GameReport {
  return (
    typeof value === "object" &&
    value !== null &&
    "report_date" in value &&
    typeof value.report_date === "string" &&
    "body" in value &&
    typeof value.body === "string"
  );
}

// 게임 개발 보고서를 최근 날짜부터 모두 가져온다. (관리자 전용)
export async function getGameReports(): Promise<GameReport[]> {
  const body = await requestJson("/game-reports");
  if (typeof body !== "object" || body === null || !("reports" in body) || !Array.isArray(body.reports) || !body.reports.every(isReport)) {
    throw new MemberApiError("서버에서 올바르지 않은 응답을 받았습니다.", 502);
  }
  return body.reports;
}

export async function deleteGameReport(reportDate: string): Promise<void> {
  await requestJson(`/game-reports/${reportDate}`, { method: "DELETE" });
}
