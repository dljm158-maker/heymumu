"use client";

import { useState } from "react";
import type { ChangeEvent, FormEvent, ReactElement, ReactNode } from "react";
import Image from "next/image";
import { CopyIcon, XIcon } from "lucide-react";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const CONTACT_EMAIL = "dljm158@gmail.com";
const MAX_FILES = 3;
// 첨부 합계 한도 (백엔드 CONTACT_MAX_TOTAL_ATTACHMENT_BYTES와 같다)
const MAX_TOTAL_BYTES = 3 * 1024 * 1024;
const IMAGE_TYPES = ".png,.jpg,.jpeg,.gif,.webp";
const DOCUMENT_TYPES = ".pdf,.txt,.doc,.docx,.hwp";
const ALLOWED_EXTENSIONS = `${IMAGE_TYPES},${DOCUMENT_TYPES}`.split(",");

type Status = { kind: "error" | "success"; text: string } | null;

function isSent(value: unknown): value is { sent: true } {
  return (
    typeof value === "object" &&
    value !== null &&
    "sent" in value &&
    value.sent === true
  );
}

export function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error(`${file.name} 파일을 읽을 수 없습니다.`));
    reader.readAsDataURL(file);
  });
}

const fieldLabelClass =
  "mb-2 text-[12px] leading-normal font-normal text-[#5b6763] dark:text-muted-foreground";
const fieldInputClass =
  "mb-4 h-auto rounded-md border-[#8d9794] bg-white px-3 py-2.5 text-[15px] md:text-[15px] dark:border-input dark:bg-background";
const fileButtonClass =
  "cursor-pointer rounded-md border border-[#8d9794] px-3.5 py-[7px] text-[13px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#1f7a5c] hover:bg-muted dark:border-input";

export function ContactDialog({
  trigger,
  children,
}: {
  trigger: ReactElement;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-48px)] max-w-[calc(100%-2rem)] gap-0 overflow-y-auto rounded-[14px] bg-white p-6 text-[16px] text-[#1f2a27] shadow-[0_12px_40px_rgb(0_0_0/25%)] ring-0 sm:max-w-[600px] dark:bg-[#1e2030] dark:text-foreground"
        overlayClassName="bg-black/45 supports-backdrop-filter:backdrop-blur-none dark:bg-black/65"
        showCloseButton={false}
      >
        <ContactForm />
      </DialogContent>
    </Dialog>
  );
}

// 대화상자를 닫으면 이 컴포넌트가 사라지므로, 다시 열 때 입력 내용이 초기화된다.
function ContactForm() {
  const [replyTo, setReplyTo] = useState("");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<Status>(null);
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
    } catch {
      setStatus({ kind: "error", text: "메일 주소를 복사하지 못했습니다." });
    }
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    setStatus(null);

    const invalid = selected.find(
      (file) =>
        !ALLOWED_EXTENSIONS.some((extension) =>
          file.name.toLowerCase().endsWith(extension),
        ),
    );
    if (invalid) {
      setStatus({
        kind: "error",
        text: "이미지 또는 PDF/TXT/DOC/HWP 파일만 첨부할 수 있습니다.",
      });
      return;
    }
    const totalBytes = [...files, ...selected].reduce((sum, file) => sum + file.size, 0);
    if (selected.some((file) => file.size === 0) || totalBytes > MAX_TOTAL_BYTES) {
      setStatus({
        kind: "error",
        text: "첨부파일은 비어 있지 않아야 하며 모두 합쳐 3MB 이하여야 합니다.",
      });
      return;
    }
    if (files.length + selected.length > MAX_FILES) {
      setStatus({
        kind: "error",
        text: `첨부파일은 최대 ${MAX_FILES}개까지 가능합니다.`,
      });
      return;
    }
    setFiles([...files, ...selected]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);
    setSending(true);

    try {
      const attachments = await Promise.all(
        files.map(async (file) => ({
          filename: file.name,
          content_base64: await readAsBase64(file),
        })),
      );
      const response = await fetch(apiUrl("/contact"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply_to: replyTo, message, attachments }),
      });
      let responseBody: unknown;
      try {
        responseBody = await response.json();
      } catch {
        setStatus({ kind: "error", text: "서버에서 올바르지 않은 응답을 받았습니다." });
        return;
      }

      if (!response.ok) {
        setStatus({
          kind: "error",
          text: hasErrorDetail(responseBody)
            ? responseBody.detail
            : `메일 발송에 실패했습니다. (HTTP ${response.status})`,
        });
        return;
      }
      if (!isSent(responseBody)) {
        setStatus({ kind: "error", text: "서버에서 올바르지 않은 응답을 받았습니다." });
        return;
      }

      setStatus({ kind: "success", text: "메일을 보냈습니다." });
      setMessage("");
      setFiles([]);
    } catch (error) {
      setStatus({
        kind: "error",
        text:
          error instanceof TypeError
            ? "백엔드에 연결할 수 없습니다."
            : error instanceof Error
              ? error.message
              : "메일 발송 중 알 수 없는 오류가 발생했습니다.",
      });
    } finally {
      setSending(false);
    }
  }

  const canSend = replyTo.trim() !== "" && message.trim() !== "" && !sending;

  return (
    <>
      <DialogClose
        render={
          <Button
            aria-label="닫기"
            className="absolute top-3.5 right-3.5 size-8 rounded-lg text-[#3f4a47] hover:bg-muted dark:text-[#c9ccda] [&_svg]:size-[18px]!"
            size="icon"
            variant="ghost"
          />
        }
      >
        <XIcon />
      </DialogClose>

      <header className="mr-8 mb-[18px] flex items-center gap-3">
        <Image
          alt=""
          className="size-12 flex-none rounded-full bg-black object-cover"
          height={48}
          src="/logo/favicon.png"
          width={48}
        />
        <div>
          <DialogTitle className="text-[18px] leading-normal font-bold">메일 보내기</DialogTitle>
          <DialogDescription className="mt-1 text-[14px] text-[#5b6763] dark:text-muted-foreground">
            아래에서 바로 보내거나, 본인 메일함에서 직접 발송하셔도 됩니다.
          </DialogDescription>
        </div>
      </header>

      <section className="mb-[18px] rounded-xl border border-[#dfe4e2] bg-[#f8f9f9] p-4 text-[12px] leading-normal text-[#5b6763] dark:border-border dark:bg-background dark:text-muted-foreground">
        <p>받는 사람 · 클릭하면 메일 주소가 복사됩니다</p>
        <Button
          className="my-2.5 h-auto max-w-full gap-2 p-0 text-[15px] font-[650] whitespace-normal text-[#1f2a27] hover:no-underline dark:text-foreground [&_svg]:size-[18px]!"
          onClick={copyEmail}
          variant="link"
        >
          <span className="underline underline-offset-4 [overflow-wrap:anywhere]">
            {CONTACT_EMAIL}
          </span>
          <CopyIcon />
        </Button>
        <span className="ml-2 text-[12px] text-brand" role="status">
          {copied ? "복사되었습니다" : ""}
        </span>
        <p>
          메일 주소를 복사해 본인 메일함에서 발송하셔도 됩니다. 아래 양식을
          이용하면 MeetMooai에게 바로 전송됩니다.
        </p>
      </section>

      <form className="flex flex-col" onSubmit={handleSubmit}>
        <Label className={fieldLabelClass} htmlFor="contact-reply-to">
          회신받을 이메일
        </Label>
        <Input
          className={fieldInputClass}
          id="contact-reply-to"
          maxLength={254}
          onChange={(event) => setReplyTo(event.target.value)}
          placeholder="you@example.com"
          required
          type="email"
          value={replyTo}
        />

        <Label className={fieldLabelClass} htmlFor="contact-message">
          내용
        </Label>
        <Textarea
          className={cn(fieldInputClass, "min-h-0 resize-y field-sizing-fixed")}
          id="contact-message"
          maxLength={5000}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="전달할 내용을 입력하세요"
          required
          rows={6}
          value={message}
        />

        <p className="mb-2 text-[12px] text-[#5b6763] dark:text-muted-foreground">
          첨부파일 (선택, 최대 {MAX_FILES}개, 합계 3MB) — 이미지 또는
          PDF/TXT/DOC/HWP 첨부 가능
        </p>
        <div className="flex flex-wrap gap-2">
          <label className={fileButtonClass}>
            이미지 선택
            <input
              accept={IMAGE_TYPES}
              className="sr-only"
              multiple
              onChange={addFiles}
              type="file"
            />
          </label>
          <label className={fileButtonClass}>
            파일 선택
            <input
              accept={DOCUMENT_TYPES}
              className="sr-only"
              multiple
              onChange={addFiles}
              type="file"
            />
          </label>
        </div>
        {files.length > 0 && (
          <ul className="mt-3 text-[13px]">
            {files.map((file, index) => (
              <li className="flex items-center justify-between gap-3 py-1" key={`${file.name}-${index}`}>
                <span className="min-w-0 [overflow-wrap:anywhere]">{file.name}</span>
                <Button
                  aria-label={`${file.name} 첨부 취소`}
                  className="h-auto rounded-md border-[#c9d0ce] bg-white px-2 py-0.5 text-[13px] font-normal text-[#a12626] dark:border-input dark:bg-background dark:text-destructive"
                  onClick={() => setFiles(files.filter((_, other) => other !== index))}
                  variant="outline"
                >
                  삭제
                </Button>
              </li>
            ))}
          </ul>
        )}

        {status && (
          <Alert
            className={cn(
              "mt-3.5 rounded-[7px] px-3 py-2.5 text-[13px] leading-normal",
              status.kind === "error"
                ? "border-[#f1b6b6] bg-[#fff3f3] text-[#a12626] dark:border-[#7a3838] dark:bg-[#3a1f24] dark:text-[#ffb4b4]"
                : "border-[#b5dccd] bg-[#eef8f4] text-[#17624a] dark:border-[#2f6b56] dark:bg-[#17322a] dark:text-[#8fe0c0]",
            )}
            role={status.kind === "error" ? "alert" : "status"}
          >
            {status.text}
          </Alert>
        )}

        <Button
          className="mt-4 h-[38px] min-w-[86px] self-end rounded-md bg-[#1f7a5c] px-[18px] text-[14px] font-[650] text-white hover:bg-[#1f7a5c] disabled:bg-[#b9bebd] disabled:opacity-100 dark:disabled:bg-[#3a3d52] dark:disabled:text-[#8d91a6]"
          disabled={!canSend}
          type="submit"
        >
          {sending ? "보내는 중" : "보내기"}
        </Button>
      </form>
    </>
  );
}
