import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentDetail } from "@/components/admin/agent-detail";
import { MemberGuard } from "@/components/member/member-guard";
import { Button } from "@/components/ui/button";
import { AGENTS, findAgent } from "@/lib/agents.config";

export function generateStaticParams() {
  return AGENTS.map((agent) => ({ agentId: agent.id }));
}

export const dynamicParams = false;

// 사무실에서 캐릭터를 누른 3팀 회원이 보는 화면. 관리자는 /admin/{id}로 간다.
// 실제 관리자 기능이 있거나(status가 "live") 관리자 전용(adminOnly)인 캐릭터는 여기서는 "준비 중"만 보여 준다.
export default async function OfficeAgentPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const agent = findAgent(agentId);
  if (!agent) notFound();
  return (
    <MemberGuard space="office">
      {agent.status === "live" || agent.adminOnly ? (
        <main className="grid flex-1 place-content-center justify-items-center gap-3 px-4 py-16 text-center">
          <h1 className="text-[28px] font-bold">{agent.name}</h1>
          <p className="text-[16px] text-[#586273] dark:text-[#a3a7ba]">준비 중</p>
          <Button className="mt-3 h-11 px-5 text-[15px]" nativeButton={false} render={<Link href="/office" />} variant="outline">
            사무실로 돌아가기
          </Button>
        </main>
      ) : (
        <AgentDetail agent={agent} backHref="/office" />
      )}
    </MemberGuard>
  );
}
