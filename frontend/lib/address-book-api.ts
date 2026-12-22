import { MemberApiError, requestJson } from "@/lib/member-api";

// 백엔드 member_schema.py의 AddressBookEntry / AddressBookResult / AddressBookInput과 같은 키
export type AddressBookEntry = { id: number; name: string; email: string; team: string; role: string };
export type AddressBookResult = { entries: AddressBookEntry[]; teams: string[]; can_edit: boolean };
export type AddressBookInput = { name: string; email: string; team: string; role: string };

function isEntry(value: unknown): value is AddressBookEntry {
  if (typeof value !== "object" || value === null) return false;
  const fields = new Map<string, unknown>(Object.entries(value));
  return typeof fields.get("id") === "number" && ["name", "email", "team", "role"].every((key) => typeof fields.get(key) === "string");
}

function isResult(value: unknown): value is AddressBookResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "entries" in value &&
    Array.isArray(value.entries) &&
    value.entries.every(isEntry) &&
    "teams" in value &&
    Array.isArray(value.teams) &&
    value.teams.every((team) => typeof team === "string") &&
    "can_edit" in value &&
    typeof value.can_edit === "boolean"
  );
}

const INVALID = "서버에서 올바르지 않은 응답을 받았습니다.";

export async function getAddressBook(): Promise<AddressBookResult> {
  const body = await requestJson("/address-book");
  if (!isResult(body)) throw new MemberApiError(INVALID, 502);
  return body;
}

// 아래 셋은 관리자만 쓸 수 있다. (백엔드가 관리자 확인)
export async function addAddressBookEntry(input: AddressBookInput): Promise<AddressBookEntry> {
  const body = await requestJson("/address-book", { method: "POST", body: JSON.stringify(input) });
  if (!isEntry(body)) throw new MemberApiError(INVALID, 502);
  return body;
}

export async function updateAddressBookEntry(id: number, input: AddressBookInput): Promise<AddressBookEntry> {
  const body = await requestJson(`/address-book/${id}`, { method: "PATCH", body: JSON.stringify(input) });
  if (!isEntry(body)) throw new MemberApiError(INVALID, 502);
  return body;
}

export async function deleteAddressBookEntry(id: number): Promise<void> {
  await requestJson(`/address-book/${id}`, { method: "DELETE" });
}
