"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { GOOGLE_ERROR_MESSAGES, GOOGLE_LOGIN_URL } from "@/lib/google-auth-api";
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

function isSignupResult(value: unknown): value is { confirmation_required: boolean } {
  return (
    typeof value === "object" &&
    value !== null &&
    "confirmation_required" in value &&
    typeof value.confirmation_required === "boolean"
  );
}

const labelClass = "text-[13px] leading-normal font-[550]";
const inlineLinkClass =
  "font-[550] text-[#171717] underline underline-offset-[3px] dark:text-[#e6e7ee]";
const inputClass =
  "h-10 rounded-[7px] border-[#dedede] bg-white px-3 text-[14px] text-[#171717] placeholder:text-[#a3a3a3] focus-visible:border-[#737373] focus-visible:ring-[3px] focus-visible:ring-[rgb(23_23_23/9%)] md:text-[14px] dark:border-[#4a4e66] dark:bg-[#15161f] dark:text-[#e6e7ee] dark:focus-visible:border-[#a3a7ba]";
const outlineButtonClass =
  "border-[#dedede] bg-white text-[14px] text-[#171717] hover:bg-[#f7f7f7] hover:text-[#171717] dark:border-[#4a4e66] dark:bg-[#1e2030] dark:text-[#e6e7ee] dark:hover:bg-[#2a2d40]";

// 이메일·비밀번호 로그인: 관리자 메일이면 관리자 페이지로, 다른 메일은 방문자로 홈페이지에 간다.
// 구글 로그인: 관리자 메일만 받는다. 다른 메일은 안내 문구와 함께 로그인 화면으로 돌아온다.
// googleError: 구글 로그인 취소·실패 코드 (app/login/page.tsx가 주소에서 읽어 넘겨준다)
export function LoginForm({ googleError }: { googleError?: string }) {
  const router = useRouter();
  const [isSignup, setIsSignup] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState(
    googleError ? (GOOGLE_ERROR_MESSAGES[googleError] ?? GOOGLE_ERROR_MESSAGES.failed) : "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNoticeMessage("");

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");
    if (typeof email !== "string" || typeof password !== "string") {
      setErrorMessage("이메일과 비밀번호를 입력해 주세요.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(apiUrl(isSignup ? "/auth/signup" : "/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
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
          hasErrorDetail(responseBody)
            ? responseBody.detail
            : `${isSignup ? "회원가입" : "로그인"}에 실패했습니다. (HTTP ${response.status})`,
        );
        return;
      }

      if (isSignup) {
        if (!isSignupResult(responseBody)) {
          setErrorMessage("인증 서버에서 올바르지 않은 응답을 받았습니다.");
          return;
        }
        setIsSignup(false);
        setNoticeMessage(
          responseBody.confirmation_required
            ? "가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요. 이미 가입한 이메일이면 메일이 오지 않으니 바로 로그인해 주세요."
            : "회원가입이 끝났습니다. 로그인해 주세요.",
        );
        return;
      }

      if (!isSuccessfulLogin(responseBody)) {
        setErrorMessage("인증 서버에서 올바르지 않은 응답을 받았습니다.");
        return;
      }

      router.push(responseBody.is_admin ? "/admin" : "/");
    } catch (error) {
      setErrorMessage(
        error instanceof TypeError
          ? "백엔드에 연결할 수 없습니다."
          : error instanceof Error
            ? `요청 중 오류가 발생했습니다: ${error.message}`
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
              {isSignup ? "회원가입" : "다시 오신 것을 환영합니다"}
            </h1>
            <p className="mt-2 text-[14px] leading-normal text-[#737373] dark:text-[#a3a7ba]">
              {isSignup ? "이메일과 비밀번호로 계정을 만드세요." : "계정에 로그인해 meetmooai를 계속 이용하세요."}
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

            <div className="grid gap-2">
              <div className={`flex items-center justify-between ${labelClass}`}>
                <Label className={labelClass} htmlFor="login-password">
                  비밀번호
                </Label>
                {!isSignup && (
                  <a className={inlineLinkClass} href="#forgot-password">
                    비밀번호를 잊으셨나요?
                  </a>
                )}
              </div>
              <Input
                autoComplete={isSignup ? "new-password" : "current-password"}
                className={inputClass}
                id="login-password"
                maxLength={isSignup ? 72 : undefined}
                minLength={isSignup ? 8 : undefined}
                name="password"
                onChange={() => setErrorMessage("")}
                placeholder={isSignup ? "8자 이상" : undefined}
                required
                type="password"
              />
            </div>

            <Button
              className="mt-0.5 h-10 w-full rounded-[7px] bg-[#171717] text-[14px] font-[550] text-white hover:bg-[#333] disabled:pointer-events-auto disabled:cursor-wait disabled:opacity-65 dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "처리 중..." : isSignup ? "회원가입" : "로그인"}
            </Button>

            <div
              aria-hidden="true"
              className="flex items-center gap-3 text-[12px] text-[#8a8a8a] before:h-px before:flex-1 before:bg-[#e8e8e8] after:h-px after:flex-1 after:bg-[#e8e8e8] dark:text-[#a3a7ba] dark:before:bg-[#353850] dark:after:bg-[#353850]"
            >
              <span>관리자 전용</span>
            </div>

            {/* 관리자 전용. 백엔드가 Supabase 구글 로그인 창으로 보내고, 관리자 메일이면 /admin, 다른 메일은 로그인하지 않고 /login으로 돌려보낸다. */}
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
            {isSignup ? "이미 계정이 있으신가요?" : "계정이 없으신가요?"}{" "}
            <button
              className={`cursor-pointer ${inlineLinkClass}`}
              onClick={() => {
                setIsSignup(!isSignup);
                setErrorMessage("");
                setNoticeMessage("");
              }}
              type="button"
            >
              {isSignup ? "로그인" : "회원가입"}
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
