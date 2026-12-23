"use client";

import Link from "next/link";
import { AgentList } from "@/components/admin/agent-list";
import { AgentOffice, useAgentStatuses } from "@/components/admin/agent-office";
import { useMemberStore } from "@/lib/stores/member-store";
import { Button } from "@/components/ui/button";

const MENU = [
  { href: "/address-book", label: "주소록" },
  { href: "/mypage", label: "My Page" },
  { href: "/mail", label: "메일 관리" },
];

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const buttonClass = "h-11 px-5 text-[15px]";

// /office: 관리자 화면의 AI 오피스를 함께 쓰는 사무실. (MemberGuard 안에서 쓴다)
// 관리자가 캐릭터를 누르면 관리자 화면으로, 그 밖의 사람은 /office 아래의 화면으로 간다.
export function OfficeView() {
  const profile = useMemberStore((state) => state.profile);
  const { statuses, updateStatus } = useAgentStatuses();
  if (!profile) return null;
  const basePath = profile.is_admin ? "/admin" : "/office";

  return (
    <main className="mx-auto grid w-full max-w-[1344px] flex-1 content-start gap-5 px-8 pt-4 pb-10 max-[900px]:px-4">
      <header>
        <h1 className="text-[28px] font-bold max-[600px]:text-[24px]">사무실</h1>
        <p className="text-[15px] text-[#586273] dark:text-[#a3a7ba]">캐릭터를 누르면 해당 화면으로 이동합니다. (움직임은 화면 연출입니다)</p>
      </header>

      <AgentOffice
        basePath={basePath}
        fallback={
          <section aria-label="사무실 목록" className="grid gap-4">
            <p className="text-[15px]" role="status">
              이 브라우저에서는 3D 화면을 표시할 수 없어 목록으로 보여 드립니다.
            </p>
            <AgentList basePath={basePath} frameClass={frameClass} statuses={statuses} />
          </section>
        }
        onStatus={updateStatus}
        statuses={statuses}
      />

      <nav aria-label="사무실 메뉴" className="flex flex-wrap gap-3">
        {MENU.map(({ href, label }) => (
          <Button className={buttonClass} key={href} nativeButton={false} render={<Link href={href} />} variant="outline">
            {label}
          </Button>
        ))}
      </nav>
    </main>
  );
}
