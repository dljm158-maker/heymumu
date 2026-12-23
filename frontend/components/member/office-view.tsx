"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { useMyOfficeRole, useOfficeRoomStore } from "@/lib/stores/office-room-store";
import { OfficeFloor } from "@/components/office/office-floor";
import { RoleRequired } from "@/components/office/role-required";
import { UnstableNotice } from "@/components/office/room-notice";
import { Button } from "@/components/ui/button";

// /office: 룸 5개짜리 사무실. 지금 들어와 있는 사람들의 캐릭터가 각자의 룸에 있다. (MemberGuard 안에서 쓴다)
// "홈" 버튼은 상단 헤더에 있다.
export function OfficeView() {
  const rooms = useOfficeRoomStore((state) => state.rooms);
  const myRole = useMyOfficeRole();
  // 앞 화면에서 내려온 만큼 내려간 채로 열리지 않게 맨 위부터 보여 준다.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  if (!rooms || !myRole) return <RoleRequired />;
  return (
    <main className="mx-auto grid w-full max-w-[1344px] flex-1 content-start gap-5 px-8 pt-4 pb-10 max-[900px]:px-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">사무실</h1>
          <UnstableNotice />
        </div>
        <Button className="h-11 px-5 text-[15px]" nativeButton={false} render={<Link href={ROLE_OFFICE_HREF} />} variant="outline">
          역할 바꾸기
        </Button>
      </header>
      <OfficeFloor occupants={rooms} />
    </main>
  );
}
