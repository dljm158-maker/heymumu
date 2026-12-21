import { apiUrl, hasErrorDetail } from "@/lib/api";

export type MailFolder = "inbox" | "sent" | "drafts";

// 백엔드 mailbox_model.py의 MailItem, MailboxResult와 같은 키
export type MailItem = {
  id: string;
  from_name: string;
  from_email: string;
  to_email: string;
  reply_to_email: string;
  subject: string;
  body: string;
  received_at: string;
};

export type MailboxResult = { folder: MailFolder; total_count: number; mails: MailItem[] };

const MAIL_KEYS = ["id", "from_name", "from_email", "to_email", "reply_to_email", "subject", "body", "received_at"];

function isMailItem(value: unknown): value is MailItem {
  if (typeof value !== "object" || value === null) return false;
  const fields = new Map<string, unknown>(Object.entries(value));
  return MAIL_KEYS.every((key) => typeof fields.get(key) === "string");
}

function isMailboxResult(value: unknown): value is MailboxResult {
  return (
    typeof value === "object" &&
    value !== null &&
    "folder" in value &&
    (value.folder === "inbox" || value.folder === "sent" || value.folder === "drafts") &&
    "total_count" in value &&
    typeof value.total_count === "number" &&
    "mails" in value &&
    Array.isArray(value.mails) &&
    value.mails.every(isMailItem)
  );
}

// 관리자 Gmail 메일함의 최근 메일. 실패하면 화면에 보여 줄 문구를 담은 오류를 던진다.
export async function getMailbox(folder: MailFolder): Promise<MailboxResult> {
  let response: Response;
  let body: unknown = null;
  try {
    response = await fetch(apiUrl(`/mails?folder=${folder}`), { cache: "no-store" });
  } catch {
    throw new Error("서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    throw new Error(hasErrorDetail(body) ? body.detail : `메일을 불러오지 못했습니다. (HTTP ${response.status})`);
  }
  if (!isMailboxResult(body)) throw new Error("서버에서 올바르지 않은 응답을 받았습니다.");
  return body;
}
