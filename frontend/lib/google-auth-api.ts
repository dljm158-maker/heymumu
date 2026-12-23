import { apiUrl, hasErrorDetail } from "@/lib/api";
import { clearOfficeRole } from "@/lib/stores/office-role-store";

// 백엔드 GET /auth/me의 GoogleUser 응답과 같은 키. 구글로 들어온 관리자와 이메일로 들어온 방문자가 함께 쓴다.
export type GoogleUser = { name: string; email: string; picture: string | null; is_admin: boolean };

// 관리자와 명단 회원 전용. 이 주소로 이동하면 백엔드가 Supabase의 구글 로그인 창으로 보낸다. (다른 메일은 로그인되지 않음)
export const GOOGLE_LOGIN_URL = apiUrl("/auth/google/login");

// 로그인 취소·실패 때 백엔드가 /login?google_error=... 로 보낸다. 코드별 안내 문구
export const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  cancelled: "구글 로그인을 취소했어요. 다시 시도하려면 아래 버튼을 눌러 주세요.",
  failed: "구글 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.",
  not_member: "팀 명단에 등록된 Google 계정만 로그인할 수 있습니다. 처음이라면 '처음 오셨나요?'로 시작해 주세요.",
};

function isGoogleUser(value: unknown): value is GoogleUser {
  return (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string" &&
    "email" in value &&
    typeof value.email === "string" &&
    "picture" in value &&
    (value.picture === null || typeof value.picture === "string") &&
    "is_admin" in value &&
    typeof value.is_admin === "boolean"
  );
}

// 로그인한 사람의 정보. 로그인 전(401)이면 null, 그 밖의 실패는 오류를 던진다.
export async function getGoogleUser(): Promise<GoogleUser | null> {
  const response = await fetch(apiUrl("/auth/me"), { cache: "no-store" });
  if (response.status === 401) {
    clearOfficeRole(); // 다른 탭에서 로그아웃했거나 로그인이 끝난 경우
    return null;
  }
  const body: unknown = await response.json();
  if (!response.ok) {
    throw new Error(hasErrorDetail(body) ? body.detail : `로그인 확인에 실패했습니다. (HTTP ${response.status})`);
  }
  if (!isGoogleUser(body)) throw new Error("로그인 확인 응답이 올바르지 않습니다.");
  return body;
}

export async function logoutGoogle(): Promise<void> {
  const response = await fetch(apiUrl("/auth/logout"), { method: "POST" });
  if (!response.ok) throw new Error(`로그아웃에 실패했습니다. (HTTP ${response.status})`);
  clearOfficeRole();
}
