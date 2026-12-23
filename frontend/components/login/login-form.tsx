"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { GOOGLE_ERROR_MESSAGES, GOOGLE_LOGIN_URL } from "@/lib/google-auth-api";
import { requestEmailLink } from "@/lib/member-api";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function isSuccessfulLogin(value: unknown): value is { authenticated: true; is_admin: boolean } {
  return (
    typeof value === "object" &&
    value !== null &&
    "authenticated" in value &&
    value.authenticated === true &&
    "is_admin" in value &&
    typeof value.is_admin === "boolean"
  );
}

const labelClass = "text-[13px] leading-normal font-[550]";
const inlineLinkClass =
  "font-[550] text-[#171717] underline underline-offset-[3px] dark:text-[#e6e7ee]";
const inputClass =
  "h-10 rounded-[7px] border-[#dedede] bg-white px-3 text-[14px] text-[#171717] placeholder:text-[#a3a3a3] focus-visible:border-[#737373] focus-visible:ring-[3px] focus-visible:ring-[rgb(23_23_23/9%)] md:text-[14px] dark:border-[#4a4e66] dark:bg-[#15161f] dark:text-[#e6e7ee] dark:focus-visible:border-[#a3a7ba]";
const outlineButtonClass =
  "border-[#dedede] bg-white text-[14px] text-[#171717] hover:bg-[#f7f7f7] hover:text-[#171717] dark:border-[#4a4e66] dark:bg-[#1e2030] dark:text-[#e6e7ee] dark:hover:bg-[#2a2d40]";

type Mode = "login" | "first-visit" | "forgot-password";

const MODE_TEXT: Record<Mode, { title: string; description: string; submit: string }> = {
  login: { title: "다시 오신 것을 환영합니다", description: "계정에 로그인해 meetmooai를 계속 이용하세요.", submit: "로그인" },
  "first-visit": {
    title: "처음 오셨나요?",
    description: "팀 명단에 등록된 이메일을 입력하면 1회용 인증 메일을 보내 드려요.",
    submit: "인증 메일 받기",
  },
  "forgot-password": {
    title: "비밀번호를 잊었어요",
    description: "이메일을 입력하면 비밀번호를 다시 설정할 수 있는 인증 메일을 보내 드려요.",
    submit: "인증 메일 받기",
  },
};

// 명단에 있든 없든 같은 안내를 보여 준다. (누가 명단에 있는지 알 수 없게)
const EMAIL_LINK_NOTICE =
  "입력한 이메일이 팀 명단에 있으면 인증 메일을 보냈어요. 메일의 링크를 눌러 계속해 주세요. 메일이 오지 않으면 관리자에게 문의해 주세요.";

const PAGE_NOTICES: Record<string, string> = {
  password_set: "비밀번호를 저장했어요. 모든 기기에서 로그아웃되었으니 새 비밀번호로 로그인해 주세요.",
};

const MEMBER_ERRORS: Record<string, string> = {
  not_member: "팀 명단에 등록된 사람만 들어올 수 있습니다.",
};

// 이메일·비밀번호 로그인: 관리자 메일이면 관리자 페이지로, 명단 회원은 사무실로 간다. 명단에 없으면 로그인할 수 없다.
// 처음 오셨나요? / 비밀번호를 잊었어요: 명단 회원에게 1회용 인증 메일을 보낸다(백엔드가 명단을 확인).
// 구글 로그인: 관리자와 명단 회원만 받는다. 다른 메일은 안내 문구와 함께 로그인 화면으로 돌아온다.
// googleError·notice·memberError: 주소에서 읽은 안내 코드 (app/login/page.tsx가 넘겨준다)
export function LoginForm({
  googleError,
  notice,
  memberError,
}: {
  googleError?: string;
  notice?: string;
  memberError?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [password, setPassword] = useState("");
  const [noticeMessage, setNoticeMessage] = useState(notice ? (PAGE_NOTICES[notice] ?? "") : "");
  const [errorMessage, setErrorMessage] = useState(
    googleError
      ? (GOOGLE_ERROR_MESSAGES[googleError] ?? GOOGLE_ERROR_MESSAGES.failed)
      : memberError
        ? (MEMBER_ERRORS[memberError] ?? "")
        : "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const text = MODE_TEXT[mode];

  function changeMode(next: Mode) {
    setMode(next);
    setPassword("");
    setErrorMessage("");
    setNoticeMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNoticeMessage("");

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");
    const typedPassword = password;
    // 보내는 순간 비밀번호 입력칸을 비운다.
    setPassword("");
    if (typeof email !== "string" || !email.trim()) {
      setErrorMessage("이메일을 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode !== "login") {
        await requestEmailLink(mode, email);
        setNoticeMessage(EMAIL_LINK_NOTICE);
        return;
      }
      if (!typedPassword) {
        setErrorMessage("비밀번호를 입력해 주세요.");
        return;
      }
      const response = await fetch(apiUrl("/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: typedPassword }),
      });
      let responseBody: unknown;
      try {
        responseBody = await response.json();
      } catch {
        setErrorMessage("인증 서버에서 올바르지 않은 응답을 받았습니다.");
        return;
      }

      if (!response.ok) {
        setErrorMessage(
          hasErrorDetail(responseBody) ? responseBody.detail : `로그인에 실패했습니다. (HTTP ${response.status})`,
        );
        return;
      }

      if (!isSuccessfulLogin(responseBody)) {
        setErrorMessage("인증 서버에서 올바르지 않은 응답을 받았습니다.");
        return;
      }

      router.push(responseBody.is_admin ? "/admin" : ROLE_OFFICE_HREF);
    } catch (error) {
      setErrorMessage(
        error instanceof TypeError
          ? "백엔드에 연결할 수 없습니다."
          : error instanceof Error
            ? error.message
            : "요청 중 알 수 없는 오류가 발생했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="fixed inset-0 grid place-items-center overflow-y-auto bg-[#f7f7f8] px-5 py-8 text-[#171717] dark:bg-[#15161f] dark:text-[#e6e7ee] max-[480px]:px-4 max-[480px]:py-6">
      <Button
        className={`absolute top-6 left-6 h-auto min-h-10 gap-2 rounded-[7px] px-3 font-normal max-[480px]:top-3 max-[480px]:left-3 ${outlineButtonClass}`}
        nativeButton={false}
        render={<Link href="/" />}
        variant="outline"
      >
        <span aria-hidden="true">←</span>
        메인으로
      </Button>

      <section aria-labelledby="login-title" className="m-auto w-[min(100%,400px)]">
        <Link
          aria-label="meetmooai 홈"
          className="mx-auto mb-7 flex w-fit items-center gap-2.5 text-[15px] font-[650]"
          href="/"
        >
          <Image
            alt=""
            className="block size-[30px] object-contain"
            height={352}
            src="/logo/logo-mark.png"
            width={387}
          />
          <span>meetmooai</span>
        </Link>

        <Card className="gap-0 rounded-xl border border-[#e5e5e5] bg-white p-[30px] text-[16px] text-inherit shadow-[0_2px_8px_rgb(0_0_0/4%)] ring-0 dark:border-[#353850] dark:bg-[#1e2030] max-[480px]:px-5 max-[480px]:py-6">
          <header className="mb-6 text-center">
            <h1 className="text-[22px] font-[650] tracking-[-0.035em]" id="login-title">
              {text.title}
            </h1>
            <p className="mt-2 text-[14px] leading-normal text-[#737373] dark:text-[#a3a7ba]">
              {text.description}
            </p>
          </header>

          {errorMessage && (
            <Alert className="mb-[18px] rounded-[7px] border-[#f1b6b6] bg-[#fff3f3] px-3 py-2.5 text-[13px] leading-normal text-[#a12626] dark:border-[#7a3838] dark:bg-[#3a1f24] dark:text-[#ffb4b4]">
              {errorMessage}
            </Alert>
          )}

          {noticeMessage && (
            <p
              className="mb-[18px] rounded-[7px] border border-[#a9d8bd] bg-[#f0faf4] px-3 py-2.5 text-[13px] leading-normal text-[#1f6b41] dark:border-[#2f6b4b] dark:bg-[#1c3328] dark:text-[#a5e3b4]"
              role="status"
            >
              {noticeMessage}
            </p>
          )}

          <form className="grid gap-[18px]" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label className={labelClass} htmlFor="login-email">
                이메일
              </Label>
              <Input
                autoComplete="email"
                className={inputClass}
                id="login-email"
                name="email"
                onChange={() => setErrorMessage("")}
                placeholder="name@example.com"
                required
                type="email"
              />
            </div>

            {mode === "login" && (
              <div className="grid gap-2">
                <div className={`flex items-center justify-between ${labelClass}`}>
                  <Label className={labelClass} htmlFor="login-password">
                    비밀번호
                  </Label>
                  <button
                    className={`cursor-pointer ${inlineLinkClass}`}
                    onClick={() => changeMode("forgot-password")}
                    type="button"
                  >
                    비밀번호를 잊었어요
                  </button>
                </div>
                <Input
                  autoComplete="current-password"
                  className={inputClass}
                  id="login-password"
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setErrorMessage("");
                  }}
                  required
                  type="password"
                  value={password}
                />
              </div>
            )}

            <Button
              className="mt-0.5 h-10 w-full rounded-[7px] bg-[#171717] text-[14px] font-[550] text-white hover:bg-[#333] disabled:pointer-events-auto disabled:cursor-wait disabled:opacity-65 dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "처리 중..." : text.submit}
            </Button>

            <div
              aria-hidden="true"
              className="flex items-center gap-3 text-[12px] text-[#8a8a8a] before:h-px before:flex-1 before:bg-[#e8e8e8] after:h-px after:flex-1 after:bg-[#e8e8e8] dark:text-[#a3a7ba] dark:before:bg-[#353850] dark:after:bg-[#353850]"
            >
              <span>또는</span>
            </div>

            {/* 백엔드가 Supabase 구글 로그인 창으로 보내고, 관리자 메일이면 /admin, 명단 회원은 역할을 고르는 오피스, 다른 메일은 로그인하지 않고 /login으로 돌려보낸다. */}
            <Button
              className={`h-10 w-full gap-[9px] rounded-[7px] font-[550] ${outlineButtonClass}`}
              nativeButton={false}
              render={<a href={GOOGLE_LOGIN_URL} />}
              variant="outline"
            >
              <span aria-hidden="true" className="text-[15px] font-bold">
                G
              </span>
              Google로 계속하기
            </Button>
          </form>

          <p className="mt-[22px] text-center text-[13px] text-[#737373] dark:text-[#a3a7ba]">
            {mode === "login" ? "처음 오셨나요?" : "이미 비밀번호가 있으신가요?"}{" "}
            <button
              className={`cursor-pointer ${inlineLinkClass}`}
              onClick={() => changeMode(mode === "login" ? "first-visit" : "login")}
              type="button"
            >
              {mode === "login" ? "인증 메일 받기" : "로그인"}
            </button>
          </p>
        </Card>

        <p className="mx-3 mt-5 text-center text-[11px] leading-[1.6] text-[#8a8a8a] dark:text-[#a3a7ba]">
          계속 진행하면 서비스 이용약관 및 개인정보 처리방침에 동의하게 됩니다.
        </p>
      </section>
    </main>
  );
}
