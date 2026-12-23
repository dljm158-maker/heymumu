"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getGoogleUser, logoutGoogle } from "@/lib/google-auth-api";
import type { GoogleUser } from "@/lib/google-auth-api";
import { getMyProfile } from "@/lib/member-api";
import { useAdminStore } from "@/lib/stores/admin-store";
import { useMemberStore } from "@/lib/stores/member-store";
import { cn } from "@/lib/utils";

const nameClass = "max-w-[160px] truncate text-[15px] font-semibold max-[480px]:max-w-[72px] max-[480px]:text-[13px]";

// 헤더 아이콘을 정하는 값. 모두 백엔드가 준 결과 그대로다. password_set이 false면 헤더가 비밀번호를 정하는 화면으로 보낸다.
export type HeaderAccess = { is_admin: boolean; can_enter_office: boolean; can_enter_lounge: boolean; password_set: boolean };

export const NO_ACCESS: HeaderAccess = { is_admin: false, can_enter_office: false, can_enter_lounge: false, password_set: true };

// 로그인한 사람(방문자 또는 관리자)의 이름과 로그아웃 버튼. 로그인 상태는 백엔드 쿠키로 유지되므로 새로고침해도 다시 불러온다.
// 관리자와 명단 회원은 이름을 누르면 My Page로 간다. 명단에 없는 방문자는 들어갈 수 없으므로 이름만 보인다.
// 관리자에게만 관리자 화면으로 가는 링크를 보여 준다. 관리자인지, 사무실과 라운지에 들어갈 수 있는지는 onAccessChange로 헤더에도 알린다.
export function GoogleUserMenu({ onAccessChange }: { onAccessChange: (access: HeaderAccess) => void }) {
  const lock = useAdminStore((state) => state.lock);
  const setProfile = useMemberStore((state) => state.setProfile);
  const setLoggedIn = useMemberStore((state) => state.setLoggedIn);
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [isMember, setIsMember] = useState(false); // 관리자이거나 명단 회원이라 My Page에 들어갈 수 있다
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let ignore = false;
    getGoogleUser()
      .then((result) => {
        if (ignore) return;
        setUser(result);
        setLoggedIn(result !== null);
        onAccessChange({ ...NO_ACCESS, is_admin: result?.is_admin === true });
        if (!result) return;
        // 사무실·라운지 아이콘은 백엔드가 준 결과로만 켠다. 확인이 안 되면 숨긴 채로 둔다.
        getMyProfile()
          .then((profile) => {
            if (ignore) return;
            setIsMember(true);
            onAccessChange(profile);
          })
          .catch(() => undefined);
      })
      .catch(() => {
        // 로그인 확인이 안 되면 로그인하지 않은 것처럼 보인다.
        if (ignore) return;
        setUser(null);
        setLoggedIn(false);
        onAccessChange(NO_ACCESS);
      });
    return () => {
      ignore = true;
      setLoggedIn(null);
    };
  }, [onAccessChange, setLoggedIn]);

  async function handleLogout() {
    setErrorMessage("");
    try {
      await logoutGoogle();
      setUser(null);
      setIsMember(false);
      setLoggedIn(false);
      onAccessChange(NO_ACCESS);
      lock(); // 관리자 전용 화면(/feature)에서 로그아웃하면 그 화면도 바로 닫는다.
      setProfile(null); // 사무실, 라운지 같은 팀원 화면도 바로 닫는다. (MemberGuard가 로그인 화면으로 보낸다)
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
      {isMember ? (
        <Link aria-label={`${user.name}님, My Page로 이동`} className={cn(nameClass, "underline underline-offset-4")} href="/mypage" title="My Page">
          {user.name}님
        </Link>
      ) : (
        <span className={nameClass} title={user.email}>
          {user.name}님
        </span>
      )}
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
