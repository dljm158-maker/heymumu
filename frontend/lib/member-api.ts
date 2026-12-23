import { apiUrl, hasErrorDetail } from "@/lib/api";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";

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

// 로그인하거나 비밀번호를 정한 뒤 갈 곳. 비밀번호 설정 전이면 설정 화면, 3팀은 역할을 고르는 오피스, 다른 팀은 메인 화면
export function memberHomeHref(profile: MemberProfile): string {
  if (!profile.password_set) return "/mypage";
  return profile.can_enter_office ? ROLE_OFFICE_HREF : "/";
}

// 새 비밀번호 설정. 지금 로그인은 그대로 있고, 백엔드가 다른 기기에서만 로그아웃시킨다.
export async function changeMyPassword(password: string, passwordConfirm: string): Promise<void> {
  await requestJson("/members/me/password", {
    method: "POST",
    body: JSON.stringify({ password, password_confirm: passwordConfirm }),
  });
}

// 백엔드 auth_schema.py의 LoginCodeResult와 같은 키
export type LoginCodeResult = { accepted: boolean; code_length: number; resend_after_seconds: number };

function isLoginCodeResult(value: unknown): value is LoginCodeResult {
  if (typeof value !== "object" || value === null) return false;
  const fields = new Map<string, unknown>(Object.entries(value));
  return (
    fields.get("accepted") === true &&
    ["code_length", "resend_after_seconds"].every((key) => typeof fields.get(key) === "number")
  );
}

// 처음 왔거나 비밀번호를 잊은 사람의 번호 요청. 응답은 누구에게나 같다.
export async function requestLoginCode(email: string): Promise<LoginCodeResult> {
  const body = await requestJson("/auth/code", { method: "POST", body: JSON.stringify({ email }) });
  if (!isLoginCodeResult(body)) throw new MemberApiError("서버에서 올바르지 않은 응답을 받았습니다.", 502);
  return body;
}

// 메일로 받은 번호를 백엔드에 보내 로그인 쿠키를 받는다.
export async function verifyLoginCode(email: string, code: string): Promise<void> {
  await requestJson("/auth/code/verify", { method: "POST", body: JSON.stringify({ email, code }) });
}
