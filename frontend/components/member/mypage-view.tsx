"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { changeMyPassword, getMyProfile, memberHomeHref, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/member-api";
import { useMemberStore } from "@/lib/stores/member-store";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const inputClass = "h-10 rounded-[7px] text-[14px] md:text-[14px]";

// /mypage: 이름·팀·담당 기능(읽기 전용)과 비밀번호 설정. 비밀번호를 정하기 전이면 비밀번호 칸만 보인다.
// 처음 정하면 3팀은 오피스로, 다른 팀은 메인 화면으로 간다. 비밀번호 입력값은 보내거나 화면을 떠나면 사라진다.
export function MypageView() {
  const router = useRouter();
  const profile = useMemberStore((state) => state.profile);
  const setProfile = useMemberStore((state) => state.setProfile);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!profile) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSavedMessage("");
    const firstTime = !profile?.password_set;
    const first = password;
    const second = passwordConfirm;
    // 보내는 순간 입력칸을 비운다.
    setPassword("");
    setPasswordConfirm("");
    if (first.length < PASSWORD_MIN_LENGTH) {
      setErrorMessage(`비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상으로 입력해 주세요.`);
      return;
    }
    if (first !== second) {
      setErrorMessage("두 비밀번호가 같지 않습니다. 다시 입력해 주세요.");
      return;
    }
    setIsSubmitting(true);
    try {
      await changeMyPassword(first, second);
      const updated = await getMyProfile();
      setProfile(updated);
      if (firstTime) router.replace(memberHomeHref(updated));
      else setSavedMessage("비밀번호를 바꿨어요. 다른 기기에서는 로그아웃됐어요.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "비밀번호를 저장하지 못했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const rows = [
    { label: "이름", value: profile.name },
    { label: "팀", value: profile.team },
    { label: "담당 기능", value: profile.role || "-" },
  ];

  return (
    <main className="mx-auto grid w-[min(100%-32px,560px)] flex-1 content-start gap-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-[650] tracking-[-0.03em]">{profile.password_set ? "My Page" : "비밀번호 정하기"}</h1>
          {!profile.password_set && (
            <p className="mt-2 text-[14px] text-[#737373] dark:text-[#a3a7ba]">
              비밀번호를 정하면 다른 화면을 쓸 수 있어요. 다음부터는 메일과 이 비밀번호로 로그인해요.
            </p>
          )}
        </div>
        {profile.password_set && (
          <div className="flex flex-wrap gap-2">
            {profile.can_enter_office && (
              <Button nativeButton={false} render={<Link href="/address-book" />} variant="outline">
                주소록
              </Button>
            )}
            <Button nativeButton={false} render={<Link href={profile.can_enter_office ? "/office" : "/"} />} variant="outline">
              {profile.can_enter_office ? "사무실로" : "메인으로"}
            </Button>
          </div>
        )}
      </header>

      {profile.password_set && (
        <Card className="gap-0 p-0">
          <dl className="divide-y">
            {rows.map((row) => (
              <div className="grid grid-cols-[110px_1fr] gap-3 px-5 py-4 text-[15px]" key={row.label}>
                <dt className="text-[#737373] dark:text-[#a3a7ba]">{row.label}</dt>
                <dd className="font-[550] break-words">{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="border-t px-5 py-3 text-[12px] text-[#8a8a8a] dark:text-[#a3a7ba]">
            이름과 팀은 관리자만 바꿀 수 있어요.
          </p>
        </Card>
      )}

      {profile.is_admin ? (
        <p className="text-[14px] text-[#737373] dark:text-[#a3a7ba]">관리자 계정의 비밀번호는 여기서 바꾸지 않습니다.</p>
      ) : (
        <Card className="p-5">
          <h2 className="text-[17px] font-[650]">{profile.password_set ? "비밀번호 바꾸기" : "새 비밀번호"}</h2>
          <p className="mt-1 text-[13px] text-[#737373] dark:text-[#a3a7ba]">
            {PASSWORD_MIN_LENGTH}자 이상 입력해 주세요.{profile.password_set && " 저장하면 다른 기기에서는 로그아웃돼요."}
          </p>
          {errorMessage && (
            <Alert className="mt-4 text-[13px]" role="alert">
              {errorMessage}
            </Alert>
          )}
          {savedMessage && (
            <p className="mt-4 text-[13px] text-[#1f6b41] dark:text-[#a5e3b4]" role="status">
              {savedMessage}
            </p>
          )}
          <form className="mt-4 grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <Label htmlFor="mypage-password">새 비밀번호</Label>
              <Input
                autoComplete="new-password"
                className={inputClass}
                id="mypage-password"
                maxLength={PASSWORD_MAX_LENGTH}
                minLength={PASSWORD_MIN_LENGTH}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mypage-password-confirm">새 비밀번호 확인</Label>
              <Input
                autoComplete="new-password"
                className={inputClass}
                id="mypage-password-confirm"
                maxLength={PASSWORD_MAX_LENGTH}
                minLength={PASSWORD_MIN_LENGTH}
                onChange={(event) => setPasswordConfirm(event.target.value)}
                required
                type="password"
                value={passwordConfirm}
              />
            </div>
            <Button className="h-10" disabled={isSubmitting} type="submit">
              {isSubmitting ? "저장 중..." : "비밀번호 저장"}
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
}
