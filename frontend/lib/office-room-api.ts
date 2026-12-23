import { requestJson, MemberApiError } from "@/lib/member-api";
import type { OfficeRoleId } from "@/lib/office-roles";

// 백엔드 office_room_schema.py의 OfficeRoom과 같은 키. 사람이 있는 룸만 온다.
export type OfficeRoom = { role_id: string; name: string; is_mine: boolean };

function isOfficeRoom(value: unknown): value is OfficeRoom {
  if (typeof value !== "object" || value === null) return false;
  const fields = new Map<string, unknown>(Object.entries(value));
  return typeof fields.get("role_id") === "string" && typeof fields.get("name") === "string" && typeof fields.get("is_mine") === "boolean";
}

// 응답이 오지 않으면 기다리다 멈추지 않게 시간을 정해 둔다.
async function post(action: "sync" | "enter" | "leave", timeoutMs: number, body?: { role_id: OfficeRoleId }): Promise<unknown> {
  return requestJson(`/office-rooms/${action}`, {
    method: "POST",
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

function readRooms(body: unknown): OfficeRoom[] {
  if (typeof body === "object" && body !== null && "rooms" in body && Array.isArray(body.rooms) && body.rooms.every(isOfficeRoom)) {
    return body.rooms;
  }
  throw new MemberApiError("서버에서 올바르지 않은 응답을 받았습니다.", 502);
}

// 내 룸을 유지하는 신호를 보내고 전체 룸 상태를 받는다.
export async function syncOfficeRooms(): Promise<OfficeRoom[]> {
  return readRooms(await post("sync", 12_000));
}

// 룸에 들어가거나 역할을 바꾼다. 다른 사람이 있으면 409 MemberApiError.
export async function enterOfficeRoom(roleId: OfficeRoleId): Promise<OfficeRoom[]> {
  return readRooms(await post("enter", 12_000, { role_id: roleId }));
}

export async function leaveOfficeRoom(): Promise<void> {
  await post("leave", 5_000);
}
