import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Clock } from "lucide-react";
import type { AgentConfig } from "@/lib/agents.config";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { cn } from "@/lib/utils";

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const sectionTitleClass = "mb-4 border-b border-[#333] pb-3 text-[20px] font-bold dark:border-[#6a6e86]";
const badgeClass =
  "inline-flex items-center gap-1.5 border border-[#d9a400] font-bold text-[#8a6a00] dark:border-[#ffd166] dark:text-[#ffd166]";

// 아직 실제 기능이 없는 에이전트의 역할 화면 (AdminGuard 안에서 쓴다). 내용은 lib/agents.config.ts에서 가져온다.
// backHref: 돌아갈 사무실 주소 (관리자 /admin, 3팀 /office)
// children: 그 에이전트만의 관리 영역 (예: persona-workspace.tsx)
export function AgentDetail({
  agent,
  backHref = "/admin",
  children,
}: {
  agent: AgentConfig;
  backHref?: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto min-h-screen max-w-[1100px] px-8 pt-7 pb-10 text-[#333] dark:text-foreground max-[900px]:px-4">
      <Link
        className={cn(
          "inline-flex min-h-10 items-center gap-1.5 px-3.5 text-[15px] font-[650] hover:bg-[#eceef3] dark:hover:bg-[#2a2d40]",
          frameClass,
        )}
        href={backHref}
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        사무실로 돌아가기
      </Link>

      <header className={cn("mt-5 flex flex-wrap items-center gap-6 p-6 max-[600px]:p-4", frameClass)}>
        <span className="grid size-28 flex-none place-items-center overflow-hidden bg-[#e4e8f0] max-[600px]:size-20 dark:bg-[#2a2d40]">
          <AgentAvatar className="size-full" look={agent.look} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold text-[#6b7280] dark:text-[#a3a7ba]">{agent.englishName}</p>
          <h1 className="mt-1 text-[34px] font-bold max-[600px]:text-[26px]">{agent.name}</h1>
          <p className="mt-2 text-[17px] text-[#586273] dark:text-[#a3a7ba]">{agent.summary}</p>
        </div>
        <span className={cn(badgeClass, "px-3 py-1.5 text-[14px]")}>
          <Clock aria-hidden="true" className="size-4" />
          준비 중
        </span>
      </header>

      {children}

      <section aria-labelledby="agent-duties-title" className={cn("mt-6 p-6 max-[600px]:p-4", frameClass)}>
        <h2 className={sectionTitleClass} id="agent-duties-title">
          맡은 일
        </h2>
        <ul className="flex list-disc flex-col gap-2 pl-5 text-[16px]">
          {agent.duties.map((duty) => (
            <li key={duty}>{duty}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="agent-features-title" className="mt-8">
        <h2 className={sectionTitleClass} id="agent-features-title">
          예정 기능
        </h2>
        <ul className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
          {agent.plannedFeatures.map((feature) => (
            <li className={cn("flex flex-col items-start gap-2 bg-[#f8f9fa] p-5 dark:bg-[#1e2030]", frameClass)} key={feature.title}>
              <span className={cn(badgeClass, "px-2 py-0.5 text-[12px]")}>준비 중</span>
              <h3 className="text-[18px] font-bold">{feature.title}</h3>
              <p className="text-[15px] leading-relaxed text-[#586273] dark:text-[#a3a7ba]">{feature.description}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
