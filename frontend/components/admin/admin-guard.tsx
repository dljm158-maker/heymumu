"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getGoogleUser } from "@/lib/google-auth-api";
import { useAdminStore } from "@/lib/stores/admin-store";
import { Button } from "@/components/ui/button";

// /admin 아래 화면은 백엔드가 관리자(관리자 메일로 로그인)라고 확인한 경우에만 보여 준다. 아니면 로그인 화면으로 보낸다.
// 새로고침하면 다시 확인한 뒤 같은 화면을 보여 준다. 백엔드가 응답하지 않으면 내보내지 않고 그 자리에서 다시 시도하게 한다.
// memberHref: 로그인은 했지만 관리자가 아닌 사람을 보낼 곳. 비로그인은 항상 로그인 화면으로 보낸다.
// (화면을 가리는 잠금일 뿐이다. 메일을 읽고 보내는 API는 백엔드에서 따로 관리자 확인을 한다.)
export function AdminGuard({ children, memberHref = "/login" }: { children: ReactNode; memberHref?: string }) {
  const router = useRouter();
  const unlocked = useAdminStore((state) => state.unlocked);
  const unlock = useAdminStore((state) => state.unlock);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (unlocked || failed) return;
    let ignore = false;
    getGoogleUser()
      .then((user) => {
        if (ignore) return;
        if (user?.is_admin) unlock();
        else router.replace(user ? memberHref : "/login");
      })
      .catch(() => {
        if (!ignore) setFailed(true);
      });
    return () => {
      ignore = true;
    };
  }, [unlocked, failed, memberHref, unlock, router]);

  if (unlocked) return children;
  return (
    <main className="grid min-h-[50vh] place-content-center justify-items-center gap-4 px-4 text-center text-[16px]">
      {failed ? (
        <>
          <p role="alert">로그인을 확인하지 못했습니다. 서버가 켜져 있는지 확인한 뒤 다시 시도해 주세요.</p>
          <Button onClick={() => setFailed(false)} variant="outline">
            다시 시도
          </Button>
        </>
      ) : (
        <p role="status">관리자 확인 중...</p>
      )}
    </main>
  );
}
