"use client";

import { Suspense, useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, BookUser, FileText, Inbox, Lock, Paperclip, PenSquare, RefreshCw, Reply, Send, X } from "lucide-react";
import { getMailbox } from "@/lib/admin-mail-api";
import type { MailboxResult, MailFolder, MailItem } from "@/lib/admin-mail-api";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { readAsBase64 } from "@/components/site/contact-dialog";
import { findAgent } from "@/lib/agents.config";

// 보내는 주소 (지금 동작하는 Resend 발신 주소와 같다)
const SENDER = "hello@meetmooai.com";
// 첨부 규칙은 홈페이지 문의 창(contact-dialog.tsx)과 같다.
const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".txt", ".doc", ".docx", ".hwp"];
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// 관리자가 아니면 메일 목록과 내용 자리에 이 문구만 보여 준다. (메일 API는 부르지 않는다)
const MEMBER_LOCKED_TEXT = "메일함 내용은 관리자만 볼 수 있습니다.";

// 폴더 하나를 불러온 결과. 아직 없으면 불러오는 중이다.
type FolderState = { status: "ready"; mailbox: MailboxResult } | { status: "error"; message: string };

const FOLDERS: { id: MailFolder; label: string; icon: typeof Inbox }[] = [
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
// 메일 길이와 관계없이 목록과 읽기 칸의 높이를 같게 둔다. 넘치는 내용은 칸 안에서 스크롤한다. (휴대폰은 내용에 맞춘다)
const paneHeightClass = "h-[75vh] min-h-[480px] max-[700px]:h-auto max-[700px]:min-h-0";
const paneTitleClass = "border-b border-[#333] px-4 py-3 text-[16px] font-bold dark:border-[#6a6e86]";
const inputClass = "h-11 rounded-none border-[#555] text-[15px] md:text-[15px] dark:border-[#6a6e86] dark:bg-[#1e2030]";

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

// 백엔드가 준 ISO 시각을 화면용으로 바꾼다. (예: 12/18 14:20)
function formatDate(value: string): string {
  const date = new Date(value);
  const two = (part: number) => String(part).padStart(2, "0");
  const year = date.getFullYear() === new Date().getFullYear() ? "" : `${date.getFullYear()}/`;
  return `${year}${two(date.getMonth() + 1)}/${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

// /admin/mail-manager(관리자)와 /mail(팀원): 메일 관리자의 메일함과 메일 쓰기 화면.
// 관리자: 메일함은 백엔드 GET /mails(관리자 확인 후 Gmail 읽기 전용), 보내기는 POST /send-email(관리자 확인 후 Resend 발송).
// 팀원(isAdmin=false): 메일 API를 부르지 않고 목록·내용 자리에 안내 문구만 보여 준다. 메일 쓰기는 잠그고 개수도 보여 주지 않는다.
// 주소의 ?to=로 받는 사람을 채운 메일 쓰기 화면을 연다. (주소록에서 이메일을 누를 때, 자동으로 보내지는 않는다)
export function MailWorkspace({ isAdmin = true }: { isAdmin?: boolean }) {
  return (
    <Suspense>
      <MailWorkspaceContent isAdmin={isAdmin} />
    </Suspense>
  );
}

function MailWorkspaceContent({ isAdmin }: { isAdmin: boolean }) {
  const agent = findAgent("mail-manager");
  const searchParams = useSearchParams();
  const initialTo = isAdmin ? (searchParams.get("to") ?? "") : "";
  const [folder, setFolder] = useState<MailFolder>("inbox");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [folders, setFolders] = useState<Partial<Record<MailFolder, FolderState>>>({});
  const [composing, setComposing] = useState(initialTo !== "");
  const [draft, setDraft] = useState<Draft>({ ...EMPTY_DRAFT, to: initialTo });
  const [notice, setNotice] = useState<Notice>(null);
  const [sending, setSending] = useState(false);

  const current = folders[folder];
  const mails = current?.status === "ready" ? current.mailbox.mails : [];
  const selected = mails.find((mail) => mail.id === selectedId) ?? mails[0] ?? null;
  const totalBytes = draft.files.reduce((sum, file) => sum + file.size, 0);

  // 아직 불러오지 않은 폴더만 읽는다. 새로고침은 결과를 지워 다시 읽게 한다. 관리자가 아니면 아예 부르지 않는다.
  useEffect(() => {
    if (!isAdmin || current) return;
    let ignore = false;
    getMailbox(folder)
      .then((mailbox): FolderState => ({ status: "ready", mailbox }))
      .catch((error: unknown): FolderState => ({
        status: "error",
        message: error instanceof Error ? error.message : "메일을 불러오지 못했습니다.",
      }))
      .then((result) => {
        if (!ignore) setFolders((previous) => ({ ...previous, [folder]: result }));
      });
    return () => {
      ignore = true;
    };
  }, [isAdmin, folder, current]);

  function openFolder(next: MailFolder) {
    setFolder(next);
    setComposing(false);
    setSelectedId(null);
  }

  function startCompose(initial: Draft = EMPTY_DRAFT) {
    if (!isAdmin) return;
    setDraft(initial);
    setNotice(null);
    setComposing(true);
  }

  function replyTo(mail: MailItem) {
    startCompose({
      to: mail.reply_to_email,
      subject: mail.subject.startsWith("Re: ") ? mail.subject : `Re: ${mail.subject}`,
      body: `\n\n---\n${formatDate(mail.received_at)} ${mail.from_name} <${mail.from_email}> 님이 쓴 메일:\n${mail.body}`,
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
    if (sending || !isAdmin) return;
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
    <main className="mx-auto min-h-screen w-full max-w-[1344px] px-8 pt-7 pb-10 text-[#333] dark:text-foreground max-[900px]:px-4">
      <Link
        className="inline-flex items-center gap-1.5 text-[15px] font-[650] text-[#586273] hover:text-inherit hover:underline dark:text-[#a3a7ba]"
        href={isAdmin ? "/admin" : "/lounge"}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {isAdmin ? "AI 오피스로 돌아가기" : "라운지로 돌아가기"}
      </Link>

      <header className="mt-5 flex flex-wrap items-center gap-4">
        {agent && (
          <span className="grid size-14 flex-none place-items-center overflow-hidden bg-[#e4e8f0] dark:bg-[#2a2d40]">
            <AgentAvatar className="size-full" look={agent.look} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold max-[600px]:text-[24px]">메일 관리자</h1>
          <p className="text-[15px] text-[#586273] dark:text-[#a3a7ba]">
            보내는 주소 <b className="font-[650] text-inherit">{SENDER}</b>
          </p>
        </div>
      </header>

      {isAdmin && folder === "sent" && (
        <p className="mt-4 bg-[#fff8e1] px-4 py-2.5 text-[14px] text-[#6b5400] dark:bg-[#2a2614] dark:text-[#ffd166]">
          Gmail에서 보낸 메일입니다. 이 화면의 <b>보내기</b>로 보낸 메일은 Gmail을 거치지 않아 여기에 나오지 않습니다.
        </p>
      )}

      <div className="mt-4 grid grid-cols-[200px_minmax(260px,360px)_minmax(0,1fr)] items-stretch gap-4 max-[1100px]:grid-cols-[180px_minmax(0,1fr)] max-[700px]:grid-cols-1">
        {/* 폴더 */}
        <nav aria-label="메일 폴더" className={cn(paneClass, "flex flex-col gap-1 p-3")}>
          {/* 새 메일과 주소록을 나란히 둔다. 관리자가 아니면 새 메일은 잠근다. */}
          <div className="mb-2 grid grid-cols-2 gap-1.5">
            <Button
              aria-label={isAdmin ? "새 메일" : "새 메일 (관리자만 쓸 수 있음)"}
              className="h-11 gap-1 rounded-none bg-[#111] px-1 text-[14px] font-[650] text-white hover:bg-[#333] disabled:opacity-45 dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
              disabled={!isAdmin}
              onClick={() => startCompose()}
            >
              {isAdmin ? <PenSquare aria-hidden="true" /> : <Lock aria-hidden="true" />}새 메일
            </Button>
            <Button
              className="h-11 gap-1 rounded-none border-[#333] px-1 text-[14px] font-[650] dark:border-[#6a6e86]"
              nativeButton={false}
              render={<Link href="/address-book" />}
              variant="outline"
            >
              <BookUser aria-hidden="true" />
              주소록
            </Button>
          </div>
          {FOLDERS.map((item) => {
            const Icon = item.icon;
            const state = folders[item.id];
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
                <span className="text-[13px] text-[#6b7280] tabular-nums dark:text-[#a3a7ba]">
                  {isAdmin && state?.status === "ready" ? state.mailbox.total_count.toLocaleString("ko-KR") : ""}
                </span>
              </button>
            );
          })}
        </nav>

        {/* 메일 목록 */}
        <section aria-label="메일 목록" className={cn(paneClass, paneHeightClass, "flex flex-col")}>
          <div className={cn(paneTitleClass, "flex items-center justify-between gap-2")}>
            <h2>
              {FOLDERS.find((item) => item.id === folder)?.label}
              {mails.length > 0 && (
                <span className="ml-2 text-[12px] font-normal text-[#6b7280] dark:text-[#a3a7ba]">최근 {mails.length}통</span>
              )}
            </h2>
            {isAdmin && (
            <Button
              aria-label="메일 새로고침"
              className="-my-1.5"
              disabled={!current}
              onClick={() => setFolders((previous) => ({ ...previous, [folder]: undefined }))}
              size="icon"
              variant="ghost"
            >
              <RefreshCw aria-hidden="true" className={cn(!current && "animate-spin")} />
            </Button>
            )}
          </div>
          {!isAdmin ? (
            <p className="px-4 py-10 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]">{MEMBER_LOCKED_TEXT}</p>
          ) : !current ? (
            <p className="px-4 py-10 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]" role="status">
              메일을 불러오는 중입니다.
            </p>
          ) : current.status === "error" ? (
            <p className="m-3 bg-[#fff4f4] px-3 py-2 text-[14px] break-words text-[#b42318] dark:bg-[#3a1d22] dark:text-[#ff9a9a]" role="alert">
              {current.message}
            </p>
          ) : mails.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]">메일이 없습니다.</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto max-[700px]:max-h-[70vh]">
              {mails.map((mail) => {
                const active = mail.id === selected?.id && !composing;
                const person = folder === "inbox" ? mail.from_name : mail.to_email || "(받는 사람 없음)";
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
                        <span className="flex-none text-[12px] text-[#6b7280] dark:text-[#a3a7ba]">{formatDate(mail.received_at)}</span>
                      </span>
                      <span className="truncate text-[14px]">{mail.subject || "(제목 없음)"}</span>
                      <span className="truncate text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">{mail.body.slice(0, 200).replace(/\s+/g, " ")}</span>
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
          className={cn(paneClass, paneHeightClass, "overflow-y-auto max-[1100px]:col-span-full")}
        >
          {!isAdmin ? (
            <p className="px-4 py-16 text-center text-[14px] text-[#6b7280] dark:text-[#a3a7ba]">{MEMBER_LOCKED_TEXT}</p>
          ) : composing ? (
            <form className="flex min-h-full flex-col" noValidate onSubmit={handleSend}>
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
                <h2 className="text-[20px] font-bold break-words">{selected.subject || "(제목 없음)"}</h2>
                <p className="mt-2 text-[14px] break-words text-[#586273] dark:text-[#a3a7ba]">
                  {selected.from_name} &lt;{selected.from_email}&gt; → {selected.to_email || "(받는 사람 없음)"} · {formatDate(selected.received_at)}
                </p>
              </div>
              <p className="min-h-0 flex-1 overflow-y-auto max-[700px]:max-h-[65vh] px-5 py-4 text-[15px] leading-relaxed break-words whitespace-pre-line">
                {selected.body || "(글 내용이 없는 메일입니다. 첨부파일이나 이미지는 Gmail에서 확인해 주세요.)"}
              </p>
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
