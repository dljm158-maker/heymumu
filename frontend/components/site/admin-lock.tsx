"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isAdminPath, useAdminStore } from "@/lib/stores/admin-store";

// /admin(과 그 아래 화면)을 떠나면 관리자 접근을 닫는다. 다시 들어가려면 로그인해야 한다.
export function AdminLock() {
  const pathname = usePathname();
  const lock = useAdminStore((state) => state.lock);

  useEffect(() => {
    if (!isAdminPath(pathname)) lock();
  }, [pathname, lock]);

  return null;
}
