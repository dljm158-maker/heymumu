import { notFound } from "next/navigation";
import { AdminGuard } from "@/components/admin/admin-guard";
import { AgentDetail } from "@/components/admin/agent-detail";
import { MailWorkspace } from "@/components/admin/mail-workspace";
import { ADMIN_AGENTS, findAdminAgent } from "@/lib/admin-agents";

// 에이전트마다 상세 화면 주소를 미리 만든다. (예: /admin/mail-manager)
export function generateStaticParams() {
  return ADMIN_AGENTS.map((agent) => ({ agentId: agent.id }));
}

export const dynamicParams = false;

export default async function AdminAgentPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const agent = findAdminAgent(agentId);
  if (!agent) notFound();
  // 메일 관리자는 메일함·메일 쓰기 화면, 나머지는 에이전트 소개 화면
  return <AdminGuard>{agent.id === "mail-manager" ? <MailWorkspace /> : <AgentDetail agentId={agent.id} />}</AdminGuard>;
}
