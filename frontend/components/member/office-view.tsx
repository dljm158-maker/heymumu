"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useOfficeMemberName } from "@/lib/office-member-name";
import { findOfficeRole, ROLE_OFFICE_HREF } from "@/lib/office-roles";
import { useOfficeRoleStore } from "@/lib/stores/office-role-store";
import { OfficeFloor } from "@/components/office/office-floor";
import { RoleRequired } from "@/components/office/role-required";
import { Button } from "@/components/ui/button";

// /office: 룸 5개짜리 사무실. 오피스에서 고른 역할의 룸에 내 캐릭터가 있다. (MemberGuard 안에서 쓴다)
// "홈" 버튼은 상단 헤더에 있다.
export function OfficeView() {
  const myRole = findOfficeRole(useOfficeRoleStore((state) => state.roleId));
  const memberName = useOfficeMemberName();
  // 앞 화면에서 내려온 만큼 내려간 채로 열리지 않게 맨 위부터 보여 준다.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  if (!myRole) return <RoleRequired />;
  return (
    <main className="mx-auto grid w-full max-w-[1344px] flex-1 content-start gap-5 px-8 pt-4 pb-10 max-[900px]:px-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">사무실</h1>
        <Button className="h-11 px-5 text-[15px]" nativeButton={false} render={<Link href={ROLE_OFFICE_HREF} />} variant="outline">
          역할 바꾸기
        </Button>
      </header>
      <OfficeFloor memberName={memberName} myRoleId={myRole.id} />
    </main>
  );
}
