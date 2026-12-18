"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAdminStore } from "@/lib/stores/admin-store";

// /admin 아래 화면은 로그인으로 들어온 경우에만 보여 준다. 주소로 직접 들어오면 메인으로 보낸다.
// (브라우저 안의 잠금일 뿐이다. 실제로 메일을 보내는 API는 백엔드에서 따로 관리자 확인을 해야 한다.)
export function AdminGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const unlocked = useAdminStore((state) => state.unlocked);

  useEffect(() => {
    if (!unlocked) router.replace("/");
  }, [unlocked, router]);

  if (!unlocked) return null;
  return children;
}
