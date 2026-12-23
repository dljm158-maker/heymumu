"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getGoogleUser, logoutGoogle } from "@/lib/google-auth-api";
import type { GoogleUser } from "@/lib/google-auth-api";
import { useAdminStore } from "@/lib/stores/admin-store";

// 로그인한 사람(방문자 또는 관리자)의 이름과 로그아웃 버튼. 로그인 상태는 백엔드 쿠키로 유지되므로 새로고침해도 다시 불러온다.
// 관리자에게만 관리자 화면으로 가는 링크를 보여 준다. 관리자인지는 onAdminChange로 헤더에도 알린다. (런처의 관리자 전용 아이콘)
export function GoogleUserMenu({ onAdminChange }: { onAdminChange: (isAdmin: boolean) => void }) {
  const lock = useAdminStore((state) => state.lock);
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let ignore = false;
    getGoogleUser()
      .then((result) => {
        if (ignore) return;
        setUser(result);
        onAdminChange(result?.is_admin === true);
      })
      .catch(() => {
        // 로그인 확인이 안 되면 로그인하지 않은 것처럼 보인다.
        if (ignore) return;
        setUser(null);
        onAdminChange(false);
      });
    return () => {
      ignore = true;
    };
  }, [onAdminChange]);

  async function handleLogout() {
    setErrorMessage("");
    try {
      await logoutGoogle();
      setUser(null);
      onAdminChange(false);
      lock(); // 관리자 전용 화면(/feature)에서 로그아웃하면 그 화면도 바로 닫는다.
    } catch {
      setErrorMessage("로그아웃하지 못했어요. 다시 눌러 주세요.");
    }
  }

  if (!user) return null;

  return (
    <div className="flex items-center gap-2 max-[480px]:gap-1.5">
      {user.is_admin && (
        <Link className="text-[15px] font-semibold underline underline-offset-4 max-[480px]:text-[13px]" href="/admin">
          관리자
        </Link>
      )}
      <span className="max-w-[160px] truncate text-[15px] font-semibold max-[480px]:max-w-[72px] max-[480px]:text-[13px]" title={user.email}>
        {user.name}님
      </span>
      <Button
        className="h-10 rounded-lg px-3 text-[14px] max-[480px]:h-9 max-[480px]:px-2.5"
        onClick={handleLogout}
        title={errorMessage || `${user.name} 로그아웃`}
        variant="outline"
      >
        로그아웃
      </Button>
      {errorMessage && (
        <span className="text-[12px] text-destructive" role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
