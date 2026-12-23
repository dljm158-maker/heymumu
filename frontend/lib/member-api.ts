import { apiUrl, hasErrorDetail } from "@/lib/api";
import { clearOfficeRole } from "@/lib/stores/office-role-store";

// 백엔드 member_schema.py의 MemberProfile과 같은 키
export type MemberProfile = {
  name: string;
  team: string;
  role: string;
  is_admin: boolean;
  password_set: boolean;
  can_enter_office: boolean; // 사무실, 주소록, 메일 관리 화면
  can_enter_lounge: boolean; // 공용 라운지
};

// 화면에서 상태 코드로 길을 나누기 위해 함께 던진다. (401 로그인 화면, 403 명단 밖 등)
export class MemberApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 72;

function isMemberProfile(value: unknown): value is MemberProfile {
  if (typeof value !== "object" || value === null) return false;
  const fields = new Map<string, unknown>(Object.entries(value));
  return (
    ["name", "team", "role"].every((key) => typeof fields.get(key) === "string") &&
    ["is_admin", "password_set", "can_enter_office", "can_enter_lounge"].every((key) => typeof fields.get(key) === "boolean")
  );
}

// 백엔드에 JSON 요청을 보내고 응답 본문을 돌려준다. 실패하면 화면에 보여 줄 문구로 MemberApiError를 던진다.
export async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      cache: "no-store",
      ...init,
      headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
    });
  } catch {
    throw new MemberApiError("서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.", 0);
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    throw new MemberApiError(
      hasErrorDetail(body) ? body.detail : `요청을 처리하지 못했습니다. (HTTP ${response.status})`,
      response.status,
    );
  }
  return body;
}

export async function getMyProfile(): Promise<MemberProfile> {
  const body = await requestJson("/members/me");
  if (!isMemberProfile(body)) throw new MemberApiError("서버에서 올바르지 않은 응답을 받았습니다.", 502);
  return body;
}

// 새 비밀번호 설정. 성공하면 백엔드가 모든 기기에서 로그아웃시킨다.
export async function changeMyPassword(password: string, passwordConfirm: string): Promise<void> {
  await requestJson("/members/me/password", {
    method: "POST",
    body: JSON.stringify({ password, password_confirm: passwordConfirm }),
  });
  clearOfficeRole();
}

// 처음 오셨나요? / 비밀번호를 잊었어요. 명단에 있든 없든 응답은 같다.
export async function requestEmailLink(kind: "first-visit" | "forgot-password", email: string): Promise<void> {
  await requestJson(`/auth/${kind}`, { method: "POST", body: JSON.stringify({ email }) });
}

// 인증 메일 링크의 1회용 값을 백엔드에 보내 로그인 쿠키를 받는다.
export async function confirmEmailLink(tokenHash: string, type: string): Promise<void> {
  await requestJson("/auth/email/confirm", { method: "POST", body: JSON.stringify({ token_hash: tokenHash, type }) });
}
