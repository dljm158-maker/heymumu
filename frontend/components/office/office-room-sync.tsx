"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { startOfficeRoomSync } from "@/lib/office-room-sync";
import type { OfficeRoomSync as Sync } from "@/lib/office-room-sync";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { resetOfficeRooms } from "@/lib/stores/office-room-store";

// 다른 사람의 룸 상태가 보이는 화면. 여기서는 자주 확인한다. (/admin에도 오피스가 있다)
const OFFICE_SCREENS = ["/office", ROLE_OFFICE_HREF, "/admin"];

// 룸 입장 상태를 주기적으로 확인한다. 룸에 들어간 채 다른 화면을 봐도 룸이 비워지지 않게 헤더에 한 번만 둔다.
// enabled: 사무실에 들어갈 수 있는 사람인지(백엔드가 준 값)
export function OfficeRoomSync({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const officeScreen = OFFICE_SCREENS.includes(pathname);
  const sync = useRef<Sync | null>(null);

  useEffect(() => {
    if (!enabled) return;
    sync.current = startOfficeRoomSync();
    return () => {
      sync.current?.stop();
      sync.current = null;
      resetOfficeRooms();
    };
  }, [enabled]);

  useEffect(() => {
    if (enabled) sync.current?.setOfficeScreen(officeScreen);
  }, [enabled, officeScreen, pathname]);

  return null;
}
