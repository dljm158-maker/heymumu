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
// - space: 들어가려는 공간. 입장 여부는 백엔드가 준 값(can_enter_office, can_enter_lounge)만 쓴다.
//   사무실에 못 들어가면 라운지로, 라운지에도 못 들어가면 메인 화면으로 보낸다. 라운지에서 사무실로 보내는 일은 없다.
// - 화면을 보는 중에 로그아웃하면 /login
export function MemberGuard({ children, space }: { children: ReactNode; space?: "office" | "lounge" }) {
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
        if ((space === "office" && !result.can_enter_office) || (space === "lounge" && !result.can_enter_lounge)) {
          router.replace(space === "office" && result.can_enter_lounge ? "/lounge" : "/");
          return;
        }
        setProfile(result);
        setChecked(true);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        setProfile(null);
        if (error instanceof MemberApiError && error.status === 401) router.replace("/login");
        else if (error instanceof MemberApiError && error.status === 403) router.replace(space ? "/" : "/login?member_error=not_member");
        else setFailed(error instanceof Error ? error.message : "로그인을 확인하지 못했습니다.");
      });
    return () => {
      ignore = true;
    };
  }, [failed, pathname, router, setProfile, space]);

  useEffect(() => {
    if (checked && !profile) router.replace("/login");
  }, [checked, profile, router]);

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
