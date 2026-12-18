"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { findAdminAgent } from "@/lib/admin-agents";
import type { AdminAgentId } from "@/lib/admin-agents";
import { AgentAvatar } from "@/components/admin/agent-sprite";
import { cn } from "@/lib/utils";

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const sectionTitleClass = "mb-4 border-b border-[#333] pb-3 text-[20px] font-bold dark:border-[#6a6e86]";

// /admin/{agentId} 에이전트 상세 화면 (AdminGuard 안에서 쓴다)
export function AgentDetail({ agentId }: { agentId: AdminAgentId }) {
  const agent = findAdminAgent(agentId);
  if (!agent) return null;

  return (
    <main className="mx-auto min-h-screen max-w-[1100px] px-8 pt-7 pb-10 text-[#333] dark:text-foreground max-[900px]:px-4">
      <Link
        className="inline-flex items-center gap-1.5 text-[15px] font-[650] text-[#586273] hover:text-inherit hover:underline dark:text-[#a3a7ba]"
        href="/admin"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        AI 오피스로 돌아가기
      </Link>

      <header className={cn("mt-5 flex flex-wrap items-center gap-6 p-6 max-[600px]:p-4", frameClass)}>
        <span className="grid size-28 flex-none place-items-center bg-[#15161f] max-[600px]:size-20">
          <AgentAvatar className="h-24 w-20 max-[600px]:h-16 max-[600px]:w-14" look={agent.look} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold tracking-wide text-[#6b7280] dark:text-[#a3a7ba]">{agent.englishName}</p>
          <h1 className="mt-1 text-[34px] font-bold max-[600px]:text-[28px]">{agent.name}</h1>
          <p className="mt-2 text-[17px] text-[#586273] dark:text-[#a3a7ba]">{agent.summary}</p>
        </div>
        <span className="inline-flex items-center gap-2 border border-[#d9a400] px-3 py-1.5 text-[13px] font-bold text-[#8a6a00] dark:border-[#ffd166] dark:text-[#ffd166]">
          화면 연출
        </span>
      </header>

      <div className="mt-6 grid grid-cols-2 items-start gap-6 max-[900px]:grid-cols-1">
        <section aria-labelledby="agent-duties-title" className={cn("p-6 max-[600px]:p-4", frameClass)}>
          <h2 className={sectionTitleClass} id="agent-duties-title">
            맡은 일
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 text-[16px]">
            {agent.duties.map((duty) => (
              <li key={duty}>{duty}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="agent-tasks-title" className={cn("p-6 max-[600px]:p-4", frameClass)}>
          <h2 className={sectionTitleClass} id="agent-tasks-title">
            오피스에서 하는 일
          </h2>
          <ul className="flex flex-wrap gap-2">
            {agent.tasks.map((task) => (
              <li
                className="border border-[#555] bg-[#f8f9fa] px-3 py-1.5 text-[14px] dark:border-[#6a6e86] dark:bg-[#1e2030]"
                key={task}
              >
                {task}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p
        className={cn(
          "mt-6 bg-[#f8f9fa] px-4 py-3 text-[15px] text-[#586273] dark:bg-[#1e2030] dark:text-[#a3a7ba]",
          frameClass,
        )}
      >
        {agent.connection}
      </p>
    </main>
  );
}
