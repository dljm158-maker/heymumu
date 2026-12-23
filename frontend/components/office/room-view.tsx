"use client";

import { useEffect } from "react";
import Link from "next/link";
import { findOfficeRole } from "@/lib/office-roles";
import type { OfficeRole } from "@/lib/office-roles";
import { useOfficeRoleStore } from "@/lib/stores/office-role-store";
import { RoleRequired } from "@/components/office/role-required";
import { Button } from "@/components/ui/button";

// 룸 5개가 함께 쓰는 화면. 실제 작업 기능은 아직 없다. (MemberGuard 안에서 쓴다)
export function RoomView({ room }: { room: OfficeRole }) {
  const myRole = findOfficeRole(useOfficeRoleStore((state) => state.roleId));
  // 앞 화면에서 내려온 만큼 내려간 채로 열리지 않게 맨 위부터 보여 준다.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  if (!myRole) return <RoleRequired />;
  return (
    <main className="mx-auto grid w-full max-w-[900px] flex-1 content-start gap-6 px-8 pt-4 pb-10 max-[900px]:px-4">
      <header>
        <p className="text-[15px] font-bold text-[#586273] dark:text-[#a3a7ba]">룸 {room.room}</p>
        <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">{room.name}</h1>
        <p className="mt-1 text-[16px]">{room.work}</p>
      </header>
      <section
        aria-label="작업 공간"
        className="grid min-h-[260px] place-content-center rounded-lg border-2 border-dashed border-[#b4b9c6] text-center text-[16px] text-[#586273] dark:border-[#6a6e86] dark:text-[#a3a7ba]"
      >
        준비 중
      </section>
      <Button className="h-11 justify-self-start px-5 text-[15px]" nativeButton={false} render={<Link href="/office" />} variant="outline">
        사무실로 돌아가기
      </Button>
    </main>
  );
}
