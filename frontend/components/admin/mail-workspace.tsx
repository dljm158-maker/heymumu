"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Inbox, Paperclip, PenSquare, Reply, Send, X } from "lucide-react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AgentAvatar } from "@/components/admin/agent-sprite";
import { readAsBase64 } from "@/components/site/contact-dialog";
import { findAdminAgent } from "@/lib/admin-agents";

// 보내는 주소 (지금 동작하는 Resend 발신 주소와 같다)
const SENDER = "hello@meetmooai.com";
// 첨부 규칙은 홈페이지 문의 창(contact-dialog.tsx)과 같다.
const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".doc", ".docx", ".hwp"];
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Folder = "inbox" | "sent" | "drafts";

// 메일 한 통. Gmail을 연결하면 백엔드 응답(같은 키)으로 바꾼다.
type MailItem = {
  id: string;
  folder: Folder;
  from_name: string;
  from_email: string;
  to_email: string;
  subject: string;
  body: string;
  received_at: string;
};

// 화면 구성을 보여 주기 위한 예시 메일. 실제 메일이 아니다.
const SAMPLE_MAILS: MailItem[] = [
  {
    id: "sample-1",
    folder: "inbox",
    from_name: "김민지",
    from_email: "minji@example.com",
    to_email: SENDER,
    subject: "협업 제안드립니다",
    body: "안녕하세요, Hey MUMU 사이트를 보고 연락드립니다.\n데이터 시각화 협업에 관심이 있으신지 여쭤보고 싶습니다.",
    received_at: "12/18 14:20",
  },
  {
    id: "sample-2",
    folder: "inbox",
    from_name: "박서준",
    from_email: "seojun@example.com",
    to_email: SENDER,
    subject: "사이트 문의: 로그인이 안 돼요",
    body: "구글 로그인 버튼을 눌렀는데 다시 메인 화면으로 돌아옵니다.\n확인 부탁드립니다.",
    received_at: "12/17 09:05",
  },
  {
    id: "sample-3",
    folder: "inbox",
    from_name: "홈페이지 문의",
    from_email: "visitor@example.com",
    to_email: SENDER,
    subject: "[MeetMooai] 홈페이지 문의",
    body: "회신 이메일: visitor@example.com\n\nCCTV 배분 결과를 내려받을 수 있나요?",
    received_at: "12/16 21:47",
  },
  {
    id: "sample-4",
    folder: "sent",
    from_name: "Hey MUMU",
    from_email: SENDER,
    to_email: "seojun@example.com",
    subject: "Re: 사이트 문의: 로그인이 안 돼요",
    body: "안녕하세요, 알려 주셔서 감사합니다.\n지금 확인 중이며 고쳐지면 다시 연락드리겠습니다.",
    received_at: "12/17 10:12",
  },
];

const FOLDERS: { id: Folder; label: string; icon: typeof Inbox }[] = [
  { id: "inbox", label: "받은편지함", icon: Inbox },
  { id: "sent", label: "보낸편지함", icon: Send },
  { id: "drafts", label: "임시보관함", icon: FileText },
];

type Draft = { to: string; subject: string; body: string; files: File[] };
type Notice = { kind: "error" | "info" | "success"; text: string } | null;

// POST /send-email 요청 (백엔드 SendEmailRequest와 같은 키)
type SendEmailRequest = {
  to_email: string;
  subject: string;
  body: string;
  attachments: { filename: string; content_base64: string }[];
};

const EMPTY_DRAFT: Draft = { to: "", subject: "", body: "", files: [] };

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const paneClass = cn("min-w-0 bg-white dark:bg-[#181a26]", frameClass);
const paneTitleClass = "border-b border-[#333] px-4 py-3 text-[16px] font-bold dark:border-[#6a6e86]";
const inputClass = "h-11 rounded-none border-[#555] text-[15px] md:text-[15px] dark:border-[#6a6e86] dark:bg-[#1e2030]";

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

// /admin/mail-manager: 메일 관리자의 메일함과 메일 쓰기 화면.
// 메일함은 아직 예시 메일이다. 보내기는 백엔드 POST /send-email(관리자 확인 후 Resend 발송)로 실제로 보낸다.
export function MailWorkspace() {
  const agent = findAdminAgent("mail-manager");
  const [folder, setFolder] = useState<Folder>("inbox");
  const [selectedId, setSelectedId] = useState<string | null>("sample-1");
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [notice, setNotice] = useState<Notice>(null);
  const [sending, setSending] = useState(false);

  const mails = SAMPLE_MAILS.filter((mail) => mail.folder === folder);
  const selected = SAMPLE_MAILS.find((mail) => mail.id === selectedId && mail.folder === folder) ?? null;
  const totalBytes = draft.files.reduce((sum, file) => sum + file.size, 0);

  function openFolder(next: Folder) {
    setFolder(next);
    setComposing(false);
    setSelectedId(SAMPLE_MAILS.find((mail) => mail.folder === next)?.id ?? null);
  }

  function startCompose(initial: Draft = EMPTY_DRAFT) {
    setDraft(initial);
    setNotice(null);
    setComposing(true);
  }

  function replyTo(mail: MailItem) {
    startCompose({
      to: mail.from_email,
      subject: mail.subject.startsWith("Re: ") ? mail.subject : `Re: ${mail.subject}`,
      body: `\n\n---\n${mail.received_at} ${mail.from_name} <${mail.from_email}> 님이 쓴 메일:\n${mail.body}`,
      files: [],
    });
  }

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";
    const files = [...draft.files, ...selectedFiles];
    if (selectedFiles.some((file) => !ALLOWED_EXTENSIONS.includes(extensionOf(file.name)))) {
      setNotice({ kind: "error", text: "이미지 또는 PDF/TXT/DOC/HWP 파일만 첨부할 수 있습니다." });
    } else if (files.length > MAX_FILES) {
      setNotice({ kind: "error", text: `첨부파일은 최대 ${MAX_FILES}개까지 가능합니다.` });
    } else if (selectedFiles.some((file) => file.size === 0) || files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) {
      setNotice({ kind: "error", text: "첨부파일은 비어 있지 않아야 하며 모두 합쳐 3MB 이하여야 합니다." });
    } else {
      setNotice(null);
      setDraft({ ...draft, files });
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    if (!EMAIL_PATTERN.test(draft.to.trim())) {
      setNotice({ kind: "error", text: "받는 사람 메일 주소를 올바르게 입력해 주세요." });
      return;
    }
    if (!draft.subject.trim()) {
      setNotice({ kind: "error", text: "제목을 입력해 주세요." });
      return;
    }
    if (!draft.body.trim()) {
      setNotice({ kind: "error", text: "내용을 입력해 주세요." });
      return;
    }

    setSending(true);
    setNotice(null);
    try {
      const payload: SendEmailRequest = {
        to_email: draft.to.trim(),
        subject: draft.subject.trim(),
        body: draft.body,
        attachments: await Promise.all(
          draft.files.map(async (file) => ({ filename: file.name, content_base64: await readAsBase64(file) })),
        ),
      };
      const response = await fetch(apiUrl("/send-email"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let responseBody: unknown = null;
      try {
        responseBody = await response.json();
      } catch {
        responseBody = null;
      }
      if (!response.ok) {
        setNotice({
          kind: "error",
          text: hasErrorDetail(responseBody) ? responseBody.detail : `메일을 보내지 못했습니다. (HTTP ${response.status})`,
        });
        return;
      }
      if (typeof responseBody !== "object" || responseBody === null || !("sent" in responseBody) || responseBody.sent !== true) {
        setNotice({ kind: "error", text: "서버에서 올바르지 않은 응답을 받았습니다." });
        return;
      }
      setDraft(EMPTY_DRAFT);
      setNotice({ kind: "success", text: `${payload.to_email}(으)로 메일을 보냈습니다.` });
    } catch (error) {
      setNotice({
        kind: "error",
        text: error instanceof Error && error.message.includes("파일") ? error.message : "서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-8 pt-7 pb-10 text-[#333] dark:text-foreground max-[900px]:px-4">
      <Link
        className="inline-flex items-center gap-1.5 text-[15px] font-[650] text-[#586273] hover:text-inherit hover:underline dark:text-[#a3a7ba]"
        href="/admin"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        AI 오피스로 돌아가기
      </Link>

      <header className="mt-5 flex flex-wrap items-center gap-4">
        {agent && (
          <span className="grid size-14 flex-none place-items-center bg-[#15161f]">
            <AgentAvatar className="h-12 w-10" look={agent.look} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold max-[600px]:text-[24px]">메일 관리자</h1>
          <p className="text-[15px] text-[#586273] dark:text-[#a3a7ba]">
            보내는 주소 <b className="font-[650] text-inherit">{SENDER}</b>
          </p>
        </div>
        <span className="border border-[#d9a400] px-3 py-1.5 text-[13px] font-bold text-[#8a6a00] dark:border-[#ffd166] dark:text-[#ffd166]">
          메일함은 예시 · 보내기는 실제 발송
        </span>
      </header>

      <p className="mt-4 bg-[#fff8e1] px-4 py-2.5 text-[14px] text-[#6b5400] dark:bg-[#2a2614] dark:text-[#ffd166]">
        아래 메일함은 화면 구성을 보여 주는 <b>예시</b>입니다. <b>보내기</b>를 누르면 실제로 메일이 발송됩니다.
      </p>

      <div className="mt-4 grid grid-cols-[200px_minmax(260px,360px)_minmax(0,1fr)] items-stretch gap-4 max-[1100px]:grid-cols-[180px_minmax(0,1fr)] max-[700px]:grid-cols-1">
        {/* 폴더 */}
        <nav aria-label="메일 폴더" className={cn(paneClass, "flex flex-col gap-1 p-3")}>
          <Button
            className="mb-2 h-11 rounded-none bg-[#111] text-[15px] font-[650] text-white hover:bg-[#333] dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
            onClick={() => startCompose()}
          >
            <PenSquare aria-hidden="true" />새 메일
          </Button>
          {FOLDERS.map((item) => {
            const Icon = item.icon;
            const count = SAMPLE_MAILS.filter((mail) => mail.folder === item.id).length;
            const active = folder === item.id && !composing;
            return (
              <button
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-2.5 px-3 text-left text-[15px] hover:bg-[#eceef3] dark:hover:bg-[#2a2d40]",
                  active && "bg-[#eceef3] font-bold dark:bg-[#2a2d40]",
                )}
                key={item.id}
                onClick={() => openFolder(item.id)}
                type="button"
              >
                <Icon aria-hidden="true" className="size-4" />
                <span className="flex-1">{item.label}</span>
                <span className="text-[13px] text-[#6b7280] tabular-nums dark:text-[#a3a7ba]">{count}</span>
              </button>
            );
          })}
        </nav>

        {/* 메일 목록 */}
        <section aria-label="메일 목록" className={cn(paneClass, "max-[1100px]:row-span-1")}>
          <h2 className={paneTitleClass}>{FOLDERS.find((item) => item.id === folder)?.label}</h2>
          {mails.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]">메일이 없습니다.</p>
          ) : (
            <ul>
              {mails.map((mail) => {
                const active = mail.id === selectedId && !composing;
                const person = folder === "sent" ? mail.to_email : mail.from_name;
                return (
                  <li className="border-b border-[#ddd] last:border-b-0 dark:border-[#2f3247]" key={mail.id}>
                    <button
                      className={cn(
                        "flex w-full flex-col gap-1 px-4 py-3 text-left hover:bg-[#f3f4f6] dark:hover:bg-[#22253a]",
                        active && "bg-[#eef4ff] dark:bg-[#26304a]",
                      )}
                      onClick={() => {
                        setSelectedId(mail.id);
                        setComposing(false);
                      }}
                      type="button"
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[15px] font-bold">{person}</span>
                        <span className="flex-none text-[12px] text-[#6b7280] dark:text-[#a3a7ba]">{mail.received_at}</span>
                      </span>
                      <span className="truncate text-[14px]">{mail.subject}</span>
                      <span className="truncate text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">{mail.body.replace(/\n/g, " ")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 읽기 또는 쓰기 */}
        <section
          aria-label={composing ? "메일 쓰기" : "메일 읽기"}
          className={cn(paneClass, "max-[1100px]:col-span-full")}
        >
          {composing ? (
            <form className="flex h-full flex-col" noValidate onSubmit={handleSend}>
              <div className="flex items-center justify-between border-b border-[#333] px-4 py-2 dark:border-[#6a6e86]">
                <h2 className="text-[16px] font-bold">새 메일</h2>
                <Button aria-label="쓰기 닫기" onClick={() => setComposing(false)} size="icon" type="button" variant="ghost">
                  <X aria-hidden="true" />
                </Button>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <p className="text-[14px] text-[#586273] dark:text-[#a3a7ba]">보내는 사람: {SENDER}</p>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mail-to">받는 사람</Label>
                  <Input
                    className={inputClass}
                    id="mail-to"
                    onChange={(event) => setDraft({ ...draft, to: event.target.value })}
                    placeholder="name@example.com"
                    type="email"
                    value={draft.to}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mail-subject">제목</Label>
                  <Input
                    className={inputClass}
                    id="mail-subject"
                    onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
                    value={draft.subject}
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <Label htmlFor="mail-body">내용</Label>
                  <Textarea
                    className="min-h-[220px] flex-1 rounded-none border-[#555] text-[15px] md:text-[15px] dark:border-[#6a6e86] dark:bg-[#1e2030]"
                    id="mail-body"
                    onChange={(event) => setDraft({ ...draft, body: event.target.value })}
                    value={draft.body}
                  />
                </div>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#555] px-3 py-1.5 text-[13px] focus-within:outline-2 focus-within:outline-offset-2 hover:bg-[#f3f4f6] dark:border-[#6a6e86] dark:hover:bg-[#22253a]">
                    <Paperclip aria-hidden="true" className="size-4" />
                    파일 첨부
                    <input accept={ALLOWED_EXTENSIONS.join(",")} className="sr-only" multiple onChange={handleFiles} type="file" />
                  </label>
                  <span className="ml-2 text-[12px] text-[#6b7280] dark:text-[#a3a7ba]">
                    최대 {MAX_FILES}개, 합계 3MB ({formatBytes(totalBytes)} 사용)
                  </span>
                  {draft.files.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {draft.files.map((file, index) => (
                        <li className="flex items-center gap-1 border border-[#ccc] px-2 py-1 text-[13px] dark:border-[#4a4e66]" key={`${file.name}-${index}`}>
                          {file.name} · {formatBytes(file.size)}
                          <button
                            aria-label={`${file.name} 빼기`}
                            className="grid size-5 place-items-center hover:bg-[#eceef3] dark:hover:bg-[#2a2d40]"
                            onClick={() => setDraft({ ...draft, files: draft.files.filter((_, at) => at !== index) })}
                            type="button"
                          >
                            <X aria-hidden="true" className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {notice && (
                  <p
                    className={cn(
                      "px-3 py-2 text-[14px]",
                      notice.kind === "error"
                        ? "bg-[#fff4f4] text-[#b42318] dark:bg-[#3a1d22] dark:text-[#ff9a9a]"
                        : notice.kind === "success"
                          ? "bg-[#eef8f3] text-[#1f6f5c] dark:bg-[#16302a] dark:text-[#7ee0b8]"
                          : "bg-[#fff8e1] text-[#6b5400] dark:bg-[#2a2614] dark:text-[#ffd166]",
                    )}
                    role={notice.kind === "error" ? "alert" : "status"}
                  >
                    {notice.text}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button className="h-11 rounded-none" onClick={() => setComposing(false)} type="button" variant="outline">
                    취소
                  </Button>
                  <Button
                    className="h-11 rounded-none bg-[#1f6f5c] px-5 text-white hover:bg-[#1f6f5c]/90"
                    disabled={sending}
                    type="submit"
                  >
                    <Send aria-hidden="true" />
                    {sending ? "보내는 중" : "보내기"}
                  </Button>
                </div>
              </div>
            </form>
          ) : selected ? (
            <article className="flex h-full flex-col">
              <div className="border-b border-[#333] px-5 py-4 dark:border-[#6a6e86]">
                <h2 className="text-[20px] font-bold">{selected.subject}</h2>
                <p className="mt-2 text-[14px] text-[#586273] dark:text-[#a3a7ba]">
                  {selected.from_name} &lt;{selected.from_email}&gt; → {selected.to_email} · {selected.received_at}
                </p>
              </div>
              <p className="flex-1 px-5 py-4 text-[15px] leading-relaxed whitespace-pre-line">{selected.body}</p>
              {folder === "inbox" && (
                <div className="border-t border-[#ddd] px-5 py-3 dark:border-[#2f3247]">
                  <Button className="h-10 rounded-none" onClick={() => replyTo(selected)} variant="outline">
                    <Reply aria-hidden="true" />
                    답장
                  </Button>
                </div>
              )}
            </article>
          ) : (
            <p className="px-4 py-16 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]">
              왼쪽에서 메일을 고르거나 새 메일을 쓰세요.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
