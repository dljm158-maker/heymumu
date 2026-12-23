"use client";

import { useEffect } from "react";
import { showRoomNotice, useOfficeRoomStore } from "@/lib/stores/office-room-store";

const NOTICE_MS = 6000;

// 역할을 고를 수 없을 때 화면 아래에 잠시 뜨는 안내. 3D 화면과 목록 어디에서 눌러도 보인다.
export function RoomNotice() {
  const notice = useOfficeRoomStore((state) => state.notice);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => showRoomNotice(""), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center" role="alert">
      {notice && (
        <p className="rounded-lg bg-[#1b1d27] px-5 py-3.5 text-center text-[15px] font-bold text-white shadow-[0_4px_16px_rgba(0,0,0,0.35)] dark:border dark:border-[#6a6e86]">
          {notice}
        </p>
      )}
    </div>
  );
}

// 상태 확인이 계속 실패할 때 사무실과 오피스 제목 아래에 보이는 안내
export function UnstableNotice() {
  const unstable = useOfficeRoomStore((state) => state.unstable && state.rooms !== null);
  if (!unstable) return null;
  return (
    <p className="text-[14px] text-[#8a5a00] dark:text-[#ffd166]" role="status">
      연결이 불안정해요. 마지막으로 확인한 상태를 보여 주고 있어요.
    </p>
  );
}
