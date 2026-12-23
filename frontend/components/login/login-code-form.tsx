"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { requestLoginCode, verifyLoginCode } from "@/lib/member-api";
import { useMemberStore } from "@/lib/stores/member-store";
import { CodeInput } from "@/components/login/code-input";
import { LoginCardTitle } from "@/components/login/login-card-title";
import { errorClass, inlineLinkClass, inputClass, labelClass, noticeClass, submitButtonClass } from "@/components/login/login-styles";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// 누구에게나 같은 안내를 보여 준다. (누가 명단에 있는지 알 수 없게)
const CODE_NOTICE = "등록된 메일이면 번호를 보냈어요. 안 보이면 스팸함도 확인해 주세요.";

// 처음 왔거나 비밀번호를 잊은 사람의 로그인. 메일을 넣으면 같은 화면에 번호 칸이 나오고, 번호가 맞으면 비밀번호를 정하는 화면으로 간다.
// 번호를 보낼지, 번호가 맞는지는 모두 백엔드가 정한다.
export function LoginCodeForm({ onBack }: { onBack: () => void }) {
  const router = useRouter();
  const setProfile = useMemberStore((state) => state.setProfile);
  const [email, setEmail] = useState("");
  const [codeLength, setCodeLength] = useState(0); // 0이면 아직 번호를 요청하지 않았다. 칸 수는 백엔드가 알려 준다.
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [noticeMessage, setNoticeMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const codeSent = codeLength > 0;

  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [resendAt]);

  async function sendCode() {
    setErrorMessage("");
    setNoticeMessage("");
    setCode("");
    setIsSubmitting(true);
    try {
      const result = await requestLoginCode(email);
      setCodeLength(result.code_length);
      setSecondsLeft(result.resend_after_seconds);
      setResendAt(Date.now() + result.resend_after_seconds * 1000);
      setNoticeMessage(CODE_NOTICE);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "번호를 요청하지 못했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function checkCode(typedCode: string) {
    setErrorMessage("");
    setNoticeMessage("");
    setIsSubmitting(true);
    try {
      await verifyLoginCode(email, typedCode);
      setProfile(null); // 이 탭에 남아 있던 다른 사람의 정보를 비운다. 새 정보는 다음 화면이 다시 확인한다.
      router.replace("/mypage");
    } catch (error) {
      setCode("");
      setErrorMessage(error instanceof Error ? error.message : "번호를 확인하지 못했습니다.");
      setIsSubmitting(false);
    }
  }

  function handleCodeChange(typedCode: string) {
    setCode(typedCode);
    // 마지막 칸까지 채우거나 붙여 넣으면 바로 확인한다.
    if (typedCode.length === codeLength && !isSubmitting) void checkCode(typedCode);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    if (!codeSent) {
      void sendCode();
      return;
    }
    if (code.length < codeLength) {
      setErrorMessage(`번호 ${codeLength}자리를 모두 입력해 주세요.`);
      return;
    }
    void checkCode(code);
  }

  function changeEmail() {
    setCodeLength(0);
    setCode("");
    setErrorMessage("");
    setNoticeMessage("");
  }

  return (
    <>
      <LoginCardTitle
        description={codeSent ? `메일로 받은 번호 ${codeLength}자리를 입력해 주세요.` : "메일로 번호를 받아 비밀번호를 정해요."}
        title={codeSent ? "번호 입력" : "번호 받기"}
      />
      {errorMessage && <Alert className={errorClass}>{errorMessage}</Alert>}
      {noticeMessage && (
        <p className={noticeClass} role="status">
          {noticeMessage}
        </p>
      )}
      <form className="grid gap-[18px]" onSubmit={handleSubmit}>
        <div className="grid gap-2">
          <div className="flex items-center justify-between text-[13px]">
            <Label className={labelClass} htmlFor="code-email">
              이메일
            </Label>
            {codeSent && (
              <button className={inlineLinkClass} disabled={isSubmitting} onClick={changeEmail} type="button">
                메일 바꾸기
              </button>
            )}
          </div>
          <Input
            autoComplete="email"
            className={inputClass}
            id="code-email"
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            readOnly={codeSent || isSubmitting}
            required
            type="email"
            value={email}
          />
        </div>
        {codeSent && (
          <div className="grid gap-2">
            <div className="flex items-center justify-between text-[13px]">
              <Label className={labelClass} htmlFor="login-code">
                번호
              </Label>
              <button className={inlineLinkClass} disabled={isSubmitting || secondsLeft > 0} onClick={() => void sendCode()} type="button">
                {secondsLeft > 0 ? `다시 보내기 (${secondsLeft}초)` : "다시 보내기"}
              </button>
            </div>
            <CodeInput id="login-code" length={codeLength} onChange={handleCodeChange} readOnly={isSubmitting} value={code} />
          </div>
        )}
        <Button className={submitButtonClass} disabled={isSubmitting} type="submit">
          {isSubmitting ? "처리 중..." : codeSent ? "확인" : "번호 받기"}
        </Button>
        <p className="text-center text-[13px]">
          <button className={inlineLinkClass} onClick={onBack} type="button">
            로그인으로 돌아가기
          </button>
        </p>
      </form>
    </>
  );
}
