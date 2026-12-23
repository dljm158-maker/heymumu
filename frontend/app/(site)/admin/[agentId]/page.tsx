import type { ComponentType } from "react";
import { notFound } from "next/navigation";
import { AdminGuard } from "@/components/admin/admin-guard";
import { AgentDetail } from "@/components/admin/agent-detail";
import { GameDevRoom } from "@/components/admin/game-dev-room";
import { MailWorkspace } from "@/components/admin/mail-workspace";
import { PersonaWorkspace } from "@/components/admin/persona-workspace";
import { AGENTS, findAgent } from "@/lib/agents.config";
import type { AgentId } from "@/lib/agents.config";

// 전용 화면이 있는 에이전트. 여기에 없으면 '준비 중' 역할 화면(AgentDetail)을 보여 준다.
const WORKSPACES: Partial<Record<AgentId, ComponentType>> = {
  "mail-manager": MailWorkspace,
  gamer: GameDevRoom,
  producer: PersonaWorkspace,
};

// 에이전트마다 상세 화면 주소를 미리 만든다. (예: /admin/mail-manager)
export function generateStaticParams() {
  return AGENTS.map((agent) => ({ agentId: agent.id }));
}

export const dynamicParams = false;

export default async function AdminAgentPage({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const agent = findAgent(agentId);
  if (!agent) notFound();
  const Workspace = WORKSPACES[agent.id];
  return <AdminGuard>{Workspace ? <Workspace /> : <AgentDetail agent={agent} />}</AdminGuard>;
}
