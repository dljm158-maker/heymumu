"use client";

import { useEffect } from "react";
import Link from "next/link";
import { LOUNGE_HREF } from "@/lib/office-roles";
import { useMyOfficeRole, useOfficeRoomStore } from "@/lib/stores/office-room-store";
import { OfficeFloor } from "@/components/office/office-floor";
import { RoleRequired } from "@/components/office/role-required";
import { UnstableNotice } from "@/components/office/room-notice";
import { Button } from "@/components/ui/button";

// /office: 룸 5개짜리 3D 사무실. 화면 테마와 상관없이 어두운 바탕을 쓴다. (MemberGuard 안에서 쓴다)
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
    <main className="mx-auto w-full max-w-[1408px] flex-1 px-4 pt-2 pb-10">
      <div className="grid gap-5 rounded-xl bg-[#14151f] px-7 pt-5 pb-7 text-white max-[900px]:gap-4 max-[900px]:px-3.5 max-[900px]:pb-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[30px] font-bold max-[600px]:text-[24px]">사무실</h1>
            <p className="mt-1 text-[15px] text-[#b6bac9] max-[600px]:text-[14px]">맡을 역할을 누르고 “라운지로 이동”을 눌러 주세요.</p>
            <div data-theme="dark">
              <UnstableNotice />
            </div>
          </div>
          <div>
            <Button className="h-11 bg-white px-5 text-[15px] text-[#14151f] hover:bg-[#dfe3ee]" nativeButton={false} render={<Link href={LOUNGE_HREF} />}>
              라운지로 이동
            </Button>
          </div>
        </header>
        <OfficeFloor occupants={rooms} />
      </div>
    </main>
  );
}
