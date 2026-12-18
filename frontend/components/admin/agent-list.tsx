import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ADMIN_AGENTS } from "@/lib/admin-agents";
import type { AdminAgentId } from "@/lib/admin-agents";
import type { AgentState } from "@/components/admin/agent-office";
import { AgentAvatar } from "@/components/admin/agent-sprite";
import { cn } from "@/lib/utils";

// AI Agent Status 칸의 에이전트 목록. 오피스에서 지금 하는 일을 함께 보여 주고, 누르면 상세 화면으로 간다.
export function AgentList({ states, frameClass }: { states: Record<AdminAgentId, AgentState>; frameClass: string }) {
  return (
    <ul className="flex flex-col gap-3">
      {ADMIN_AGENTS.map((agent) => {
        const state = states[agent.id];
        return (
          <li key={agent.id}>
            <Link
              className={cn(
                "flex items-center gap-4 bg-[#f8f9fa] px-3.5 py-3 transition-colors hover:bg-[#eceef3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] dark:bg-[#1e2030] dark:hover:bg-[#2a2d40]",
                frameClass,
              )}
              href={`/admin/${agent.id}`}
            >
              <span className="grid size-14 flex-none place-items-center bg-[#15161f]">
                <AgentAvatar className="h-12 w-10" look={agent.look} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[18px] font-bold">{agent.name}</span>
                  <span className="text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">{agent.englishName}</span>
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-[14px] text-[#586273] dark:text-[#a3a7ba]">
                  <span
                    aria-hidden="true"
                    className={cn("size-2 flex-none rounded-full", state.moving ? "bg-[#ffd166]" : "bg-[#3fae6a]")}
                  />
                  <span aria-live="off">{state.moving ? "이동 중" : state.activity}</span>
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 flex-none text-[#6b7280]" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
