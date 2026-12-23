"use client";

import Link from "next/link";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { useOfficeRoomStore } from "@/lib/stores/office-room-store";
import { Button } from "@/components/ui/button";

// 룸에 들어가지 않고 사무실이나 룸 주소로 왔거나, 있던 룸이 비워진 사람에게 보이는 안내. 자동으로 이동시키지 않는다.
export function RoleRequired() {
  const checking = useOfficeRoomStore((state) => state.rooms === null);
  const unstable = useOfficeRoomStore((state) => state.unstable);
  const roomLost = useOfficeRoomStore((state) => state.roomLost);
  if (checking) {
    return (
      <main className="grid min-h-[50vh] flex-1 place-content-center px-4 text-center text-[16px]">
        <p role="status">{unstable ? "룸 상태를 확인하지 못했어요. 다시 시도하고 있어요." : "룸 상태 확인 중..."}</p>
      </main>
    );
  }
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-[24px] font-bold">{roomLost ? "내 룸이 비워졌어요" : "먼저 역할을 골라 주세요"}</h1>
      {roomLost && <p className="text-[16px]">연결이 3분 넘게 끊겼거나 다른 곳에서 로그아웃했어요. 역할을 다시 골라 주세요.</p>}
      <Button className="h-11 px-5 text-[15px]" nativeButton={false} render={<Link href={ROLE_OFFICE_HREF} />}>
        오피스로 가기
      </Button>
    </main>
  );
}
