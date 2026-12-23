"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getMyProfile, MemberApiError } from "@/lib/member-api";
import { useMemberStore } from "@/lib/stores/member-store";
import { Button } from "@/components/ui/button";

// 팀원 공간의 입구. 백엔드가 관리자 또는 명단 회원이라고 확인한 경우에만 보여 준다.
// - 비로그인 → /login, 명단 밖 → /login (안내 문구)
// - 비밀번호 설정 전 → /mypage
// - office: 사무실과 공용 라운지. 백엔드가 입장을 허용하지 않은 회원과 명단 밖은 메인 화면으로 보낸다.
export function MemberGuard({ children, office = false }: { children: ReactNode; office?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const profile = useMemberStore((state) => state.profile);
  const setProfile = useMemberStore((state) => state.setProfile);
  const [failed, setFailed] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (failed) return;
    let ignore = false;
    getMyProfile()
      .then((result) => {
        if (ignore) return;
        if (!result.password_set && pathname !== "/mypage") {
          router.replace("/mypage");
          return;
        }
        if (office && !result.can_enter_office) {
          router.replace("/");
          return;
        }
        setProfile(result);
        setChecked(true);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setProfile(null);
        if (error instanceof MemberApiError && error.status === 401) router.replace("/login");
        else if (error instanceof MemberApiError && error.status === 403) router.replace(office ? "/" : "/login?member_error=not_member");
        else setFailed(error instanceof Error ? error.message : "로그인을 확인하지 못했습니다.");
      });
    return () => {
      ignore = true;
    };
  }, [failed, office, pathname, router, setProfile]);

  if (checked && profile) return children;
  return (
    <main className="grid min-h-[50vh] flex-1 place-content-center justify-items-center gap-4 px-4 text-center text-[16px]">
      {failed ? (
        <>
          <p role="alert">{failed}</p>
          <Button onClick={() => setFailed("")} variant="outline">
            다시 시도
          </Button>
        </>
      ) : (
        <p role="status">로그인 확인 중...</p>
      )}
    </main>
  );
}
