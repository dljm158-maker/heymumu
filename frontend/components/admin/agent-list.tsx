import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AGENTS } from "@/lib/agents.config";
import { STATE_DOT_CLASS } from "@/components/admin/agent-office";
import type { AgentStatuses } from "@/components/admin/agent-office";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { cn } from "@/lib/utils";

// basePath: 캐릭터 화면이 있는 주소. 관리자 화면(/admin)이 아니면 실제 기능이 있는 캐릭터도 "준비 중"으로 보인다.
// AI Agent Status 칸의 에이전트 목록. 오피스에서 지금 하는 일을 함께 보여 주고, 누르면 상세 화면으로 간다.
export function AgentList({
  statuses,
  frameClass,
  basePath = "/admin",
}: {
  statuses: AgentStatuses;
  frameClass: string;
  basePath?: string;
}) {
  return (
    <ul className="flex flex-col gap-3">
      {AGENTS.map((agent) => {
        const status = statuses[agent.id];
        return (
          <li key={agent.id}>
            <Link
              className={cn(
                "flex items-center gap-4 bg-[#f8f9fa] px-3.5 py-3 transition-colors hover:bg-[#eceef3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] dark:bg-[#1e2030] dark:hover:bg-[#2a2d40]",
                frameClass,
              )}
              href={`${basePath}/${agent.id}`}
            >
              <span className="grid size-14 flex-none place-items-center overflow-hidden bg-[#e4e8f0] dark:bg-[#2a2d40]">
                <AgentAvatar className="size-full" look={agent.look} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[18px] font-bold">{agent.name}</span>
                  <span className="text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">{agent.englishName}</span>
                  {(agent.status === "preparing" || basePath !== "/admin") && (
                    <span className="border border-[#d9a400] px-1.5 py-0.5 text-[11px] font-bold text-[#8a6a00] dark:border-[#ffd166] dark:text-[#ffd166]">
                      준비 중
                    </span>
                  )}
                </span>
                <span className="mt-1 flex items-center gap-1.5 text-[14px] text-[#586273] dark:text-[#a3a7ba]">
                  <span
                    aria-hidden="true"
                    className={cn("size-2 flex-none rounded-full", STATE_DOT_CLASS[status.state])}
                  />
                  <span aria-live="off">{status.activity}</span>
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
