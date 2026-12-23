"use client";

import { useEffect } from "react";
import { useMemberStore } from "@/lib/stores/member-store";
import { AgentList } from "@/components/admin/agent-list";
import { AgentOffice } from "@/components/admin/agent-office";
import { UnstableNotice } from "@/components/office/room-notice";
import { useRoleOffice } from "@/components/office/role-office";
import { cn } from "@/lib/utils";

const frameClass = "border border-[#333] dark:border-[#6a6e86]";

// /office/roles: 역할을 고르고 사무실로 가는 오피스. 메일관리자와 게이머는 관리자에게만 눌린다. (MemberGuard 안에서 쓴다)
// "홈" 버튼은 상단 헤더에 있다.
export function RoleOfficeView() {
  const isAdmin = useMemberStore((state) => state.profile?.is_admin === true);
  const { statuses, updateStatus, selected, setSelected } = useRoleOffice();
  // 앞 화면에서 내려온 만큼 내려간 채로 열리지 않게 맨 위부터 보여 준다.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <main className="mx-auto grid w-full max-w-[1344px] flex-1 content-start gap-5 px-8 pt-4 pb-10 max-[900px]:px-4">
      <header>
        <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">오피스</h1>
        <p className="mt-1 text-[15px] text-[#586273] dark:text-[#a3a7ba]">맡을 역할을 누르고 “사무실로 이동”을 눌러 주세요.</p>
        <UnstableNotice />
      </header>
      <div className={cn("min-w-0", frameClass)}>
        <AgentOffice adminLocked={!isAdmin} onSelect={setSelected} onStatus={updateStatus} selected={selected} statuses={statuses} />
      </div>
      <AgentList frameClass={frameClass} adminLocked={!isAdmin} onSelect={setSelected} selected={selected} statuses={statuses} />
    </main>
  );
}
