import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { AgentDetail } from "@/components/admin/agent-detail";
import { findAgent } from "@/lib/agents.config";
import { PERSONA_PAGE, PERSONA_SERVICES } from "@/lib/persona-services";
import type { PersonaService } from "@/lib/persona-services";
import { cn } from "@/lib/utils";

const frameClass = "border border-[#333] dark:border-[#6a6e86]";
const sectionTitleClass = "mb-4 border-b border-[#333] pb-3 text-[20px] font-bold dark:border-[#6a6e86]";

const STATUS_VIEW: Record<PersonaService["status"], { label: string; className: string }> = {
  live: { label: "운영 중", className: "border-[#1f6f5c] text-[#1f6f5c] dark:border-[#7ee0b8] dark:text-[#7ee0b8]" },
  preparing: { label: "준비 중", className: "border-[#d9a400] text-[#8a6a00] dark:border-[#ffd166] dark:text-[#ffd166]" },
  planned: { label: "계획", className: "border-[#8b91a0] text-[#586273] dark:border-[#6a6e86] dark:text-[#a3a7ba]" },
};

// /admin/content-planner: 콘텐츠 기획자가 페르소나(사주 등) 페이지를 관리하는 화면.
// 관리 화면을 그대로 두고 확인할 수 있게 방문자 페이지는 새 탭으로 연다.
export function PersonaWorkspace() {
  const agent = findAgent("content-planner");
  if (!agent) return null;

  return (
    <AgentDetail agent={agent}>
      <section aria-labelledby="persona-page-title" className={cn("mt-6 p-6 max-[600px]:p-4", frameClass)}>
        <h2 className={sectionTitleClass} id="persona-page-title">
          연결된 페르소나 페이지
        </h2>
        <h3 className="text-[22px] font-bold">{PERSONA_PAGE.title}</h3>
        <p className="mt-2 text-[16px] leading-relaxed text-[#586273] dark:text-[#a3a7ba]">{PERSONA_PAGE.description}</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {PERSONA_PAGE.tags.map((tag) => (
            <li className="bg-[#eceef3] px-2.5 py-1 text-[13px] dark:bg-[#2a2d40]" key={tag}>
              {tag}
            </li>
          ))}
        </ul>
        <Link
          className="mt-5 inline-flex min-h-11 items-center gap-2 bg-[#111] px-4 text-[15px] font-[650] text-white hover:bg-[#333] dark:bg-[#e6e7ee] dark:text-[#15161f] dark:hover:bg-white"
          href={PERSONA_PAGE.href}
          rel="noopener"
          target="_blank"
        >
          페르소나 페이지 열기
          <ExternalLink aria-hidden="true" className="size-4" />
          <span className="sr-only">(새 탭)</span>
        </Link>
      </section>

      <section aria-labelledby="persona-services-title" className={cn("mt-6 p-6 max-[600px]:p-4", frameClass)}>
        <h2 className={sectionTitleClass} id="persona-services-title">
          페르소나 서비스
        </h2>
        <ul className="divide-y divide-[#ddd] dark:divide-[#2f3247]">
          {PERSONA_SERVICES.map((service) => {
            const status = STATUS_VIEW[service.status];
            return (
              <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 first:pt-0 last:pb-0" key={service.id}>
                <div className="min-w-0 flex-1 basis-[240px]">
                  <h3 className="flex flex-wrap items-center gap-2 text-[18px] font-bold">
                    {service.name}
                    <span className={cn("border px-2 py-0.5 text-[12px] font-bold", status.className)}>{status.label}</span>
                  </h3>
                  <p className="mt-1 text-[15px] text-[#586273] dark:text-[#a3a7ba]">{service.description}</p>
                </div>
                {service.href && (
                  <Link
                    aria-label={`${service.name} 페이지 보기 (새 탭)`}
                    className={cn(
                      "inline-flex min-h-10 items-center gap-1.5 px-3 text-[14px] font-[650] hover:bg-[#eceef3] dark:hover:bg-[#2a2d40]",
                      frameClass,
                    )}
                    href={service.href}
                    rel="noopener"
                    target="_blank"
                  >
                    페이지 보기
                    <ExternalLink aria-hidden="true" className="size-4" />
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </AgentDetail>
  );
}
