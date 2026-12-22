"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { confirmEmailLink } from "@/lib/member-api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// 인증 메일 링크가 여는 화면. 메일 검사 프로그램이 링크를 미리 열어도 1회용 값이 쓰이지 않도록 버튼을 눌러야 확인한다.
export function EmailConfirmView({ tokenHash, type }: { tokenHash: string; type: string }) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState(tokenHash && type ? "" : "인증 링크가 올바르지 않습니다. 인증 메일을 다시 받아 주세요.");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleConfirm() {
    setErrorMessage("");
    setIsSubmitting(true);
    try {
      await confirmEmailLink(tokenHash, type);
      router.replace("/mypage");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "인증하지 못했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="fixed inset-0 grid place-items-center overflow-y-auto bg-[#f7f7f8] px-5 py-8 dark:bg-[#15161f]">
      <Card className="w-[min(100%,400px)] gap-4 p-7 text-center">
        <h1 className="text-[22px] font-[650]">메일 인증</h1>
        <p className="text-[14px] text-[#737373] dark:text-[#a3a7ba]">
          아래 버튼을 누르면 인증을 마치고 My Page에서 비밀번호를 설정해요.
        </p>
        {errorMessage && (
          <Alert className="text-left text-[13px]" role="alert">
            {errorMessage}
          </Alert>
        )}
        <Button className="h-10" disabled={isSubmitting || !tokenHash || !type} onClick={handleConfirm} type="button">
          {isSubmitting ? "확인 중..." : "인증하고 계속하기"}
        </Button>
        <Link className="text-[13px] underline underline-offset-[3px]" href="/login">
          로그인 화면으로
        </Link>
      </Card>
    </main>
  );
}
