"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LOUNGE_HREF } from "@/lib/office-roles";
import { useMemberStore } from "@/lib/stores/member-store";
import { AgentList } from "@/components/admin/agent-list";
import { AgentOffice } from "@/components/admin/agent-office";
import { UnstableNotice } from "@/components/office/room-notice";
import { useRoleOffice } from "@/components/office/role-office";
import { Button } from "@/components/ui/button";

// /lounge: 역할을 고르고 사무실로 가는 라운지. (MemberGuard 안에서 쓴다)
// 사무실에 들어갈 수 있는 사람(백엔드가 준 값)에게만 보이고, 다른 팀에게는 아직 준비 중이다.
export function LoungeView() {
  const canEnterOffice = useMemberStore((state) => state.profile?.can_enter_office === true);
  return canEnterOffice ? <RoleLounge /> : <PreparingLounge />;
}

// 메일관리자와 게이머의 화면은 관리자에게만 열린다. 화면 테마와 상관없이 사무실과 같은 어두운 바탕을 쓴다.
function RoleLounge() {
  const isAdmin = useMemberStore((state) => state.profile?.is_admin === true);
  const { statuses, updateStatus, selected, setSelected } = useRoleOffice();
  // 앞 화면에서 내려온 만큼 내려간 채로 열리지 않게 맨 위부터 보여 준다.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <main className="mx-auto w-full max-w-[1408px] flex-1 px-4 pt-2 pb-10">
      <div className="grid gap-5 rounded-xl bg-[#14151f] px-7 pt-5 pb-7 text-white max-[900px]:gap-4 max-[900px]:px-3.5 max-[900px]:pb-4" data-theme="dark">
        <header>
          <h1 className="text-[30px] font-bold max-[600px]:text-[24px]">라운지</h1>
          <p className="mt-1 text-[15px] text-[#b6bac9] max-[600px]:text-[14px]">맡을 역할을 누르고 “사무실로 이동”을 눌러 주세요.</p>
          <UnstableNotice />
        </header>
        <AgentOffice adminLocked={!isAdmin} onSelect={setSelected} onStatus={updateStatus} selected={selected} statuses={statuses} />
        <AgentList adminLocked={!isAdmin} frameClass="border border-[#3a3e52]" onSelect={setSelected} selected={selected} statuses={statuses} />
      </div>
    </main>
  );
}

function PreparingLounge() {
  return (
    <main className="grid flex-1 place-content-center justify-items-center gap-3 px-4 py-16 text-center">
      <h1 className="text-[28px] font-bold">라운지</h1>
      <p className="text-[16px] text-[#586273] dark:text-[#a3a7ba]">준비 중</p>
      <Button className="mt-3 h-11 px-5 text-[15px]" nativeButton={false} render={<Link href="/mypage" />} variant="outline">
        My Page
      </Button>
    </main>
  );
}

// 예전 주소(/office/roles)로 온 사람을 라운지로 보낸다. 구글 로그인도 아직 이 주소로 돌아온다.
export function LoungeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(LOUNGE_HREF);
  }, [router]);
  return null;
}
