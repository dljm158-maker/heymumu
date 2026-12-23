"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useMemberStore } from "@/lib/stores/member-store";

// 메인 화면의 로그인 버튼. 로그인하지 않았다고 확인된 사람에게만 보인다. (확인은 헤더의 GoogleUserMenu)
export function HomeLoginButton() {
  const loggedIn = useMemberStore((state) => state.loggedIn);
  if (loggedIn !== false) return null;
  return (
    <Button className="mt-6 h-12 px-7 text-[17px]" nativeButton={false} render={<Link href="/login" />}>
      로그인
    </Button>
  );
}
