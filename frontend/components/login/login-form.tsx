"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiUrl, hasErrorDetail } from "@/lib/api";
import { GOOGLE_ERROR_MESSAGES, GOOGLE_LOGIN_URL } from "@/lib/google-auth-api";
import { getMyProfile, memberHomeHref } from "@/lib/member-api";
import { useMemberStore } from "@/lib/stores/member-store";
import { LoginCardTitle } from "@/components/login/login-card-title";
import { LoginCodeForm } from "@/components/login/login-code-form";
import { errorClass, inlineLinkClass, inputClass, labelClass, submitButtonClass } from "@/components/login/login-styles";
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

const outlineButtonClass =
  "border-[#dedede] bg-white text-[14px] text-[#171717] hover:bg-[#f7f7f7] hover:text-[#171717] dark:border-[#4a4e66] dark:bg-[#1e2030] dark:text-[#e6e7ee] dark:hover:bg-[#2a2d40]";

const MEMBER_ERRORS: Record<string, string> = {
  not_member: "명단에 등록된 사람만 들어올 수 있어요.",
};

// 이메일·비밀번호 로그인: 관리자는 관리자 페이지로, 3팀은 역할을 고르는 오피스로, 다른 팀은 메인 화면으로 간다.
// 처음이거나 비밀번호를 잊었어요: 메일로 번호를 받아 비밀번호를 정한다. (LoginCodeForm)
// 구글 로그인: 관리자용으로 안내한다. 명단 밖 메일은 안내 문구와 함께 로그인 화면으로 돌아온다.
// googleError·memberError: 주소에서 읽은 안내 코드 (app/login/page.tsx가 넘겨준다)
export function LoginForm({ googleError, memberError }: { googleError?: string; memberError?: string }) {
  const router = useRouter();
  const setProfile = useMemberStore((state) => state.setProfile);
  const [codeMode, setCodeMode] = useState(false);
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(
    googleError
      ? (GOOGLE_ERROR_MESSAGES[googleError] ?? GOOGLE_ERROR_MESSAGES.failed)
      : memberError
        ? (MEMBER_ERRORS[memberError] ?? "")
        : "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  function changeCodeMode(next: boolean) {
    setCodeMode(next);
    setPassword("");
    setErrorMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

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

      if (responseBody.is_admin) {
        router.push("/admin");
        return;
      }
      const profile = await getMyProfile();
      setProfile(profile);
      router.push(memberHomeHref(profile));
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
          {codeMode ? (
            <LoginCodeForm onBack={() => changeCodeMode(false)} />
          ) : (
            <>
              <LoginCardTitle description="메일과 비밀번호로 로그인해 주세요." title="팀원 로그인" />
              {errorMessage && <Alert className={errorClass}>{errorMessage}</Alert>}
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
                  <Label className={labelClass} htmlFor="login-password">
                    비밀번호
                  </Label>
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

                <Button
                  className={submitButtonClass}
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? "처리 중..." : "로그인"}
                </Button>

                <p className="text-center text-[13px]">
                  <button className={inlineLinkClass} onClick={() => changeCodeMode(true)} type="button">
                    처음이거나 비밀번호를 잊었어요
                  </button>
                </p>

                <div
                  aria-hidden="true"
                  className="flex items-center gap-3 text-[12px] text-[#8a8a8a] before:h-px before:flex-1 before:bg-[#e8e8e8] after:h-px after:flex-1 after:bg-[#e8e8e8] dark:text-[#a3a7ba] dark:before:bg-[#353850] dark:after:bg-[#353850]"
                >
                  <span>관리자</span>
                </div>

                {/* 백엔드가 Supabase 구글 로그인 창으로 보내고, 관리자 메일이면 /admin, 3팀은 역할을 고르는 오피스, 다른 팀은 메인 화면, 다른 메일은 로그인하지 않고 /login으로 돌려보낸다. */}
                <Button
                  className={`h-10 w-full gap-[9px] rounded-[7px] font-[550] ${outlineButtonClass}`}
                  nativeButton={false}
                  render={<a href={GOOGLE_LOGIN_URL} />}
                  variant="outline"
                >
                  <span aria-hidden="true" className="text-[15px] font-bold">
                    G
                  </span>
                  Google로 로그인
                </Button>
              </form>
            </>
          )}
        </Card>

        <p className="mx-3 mt-5 text-center text-[11px] leading-[1.6] text-[#8a8a8a] dark:text-[#a3a7ba]">
          계속 진행하면 서비스 이용약관 및 개인정보 처리방침에 동의하게 됩니다.
        </p>
      </section>
    </main>
  );
}
