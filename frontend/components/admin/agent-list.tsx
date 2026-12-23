import type { ComponentProps } from "react";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { LOCKED_MAIL_MANAGERS, MAIL_MANAGERS } from "@/components/admin/agent-office";
import { ActorSummary, RoleList, ROW_CLASS } from "@/components/office/role-list";
import { cn } from "@/lib/utils";

// 오피스 아래 목록: 역할 선택 목록에 메일관리자를 더한 것. 3D를 쓸 수 없을 때도 이 목록으로 같은 일을 할 수 있다.
export function AgentList({
  mailLocked = false,
  ...props
}: Omit<ComponentProps<typeof RoleList>, "children"> & { mailLocked?: boolean }) {
  return (
    <RoleList {...props}>
      {(mailLocked ? LOCKED_MAIL_MANAGERS : MAIL_MANAGERS).map((actor) => (
        <li key={actor.id}>
          {actor.href === null ? (
            <div className={cn(ROW_CLASS, props.frameClass, "cursor-not-allowed opacity-60 hover:bg-[#f8f9fa] dark:hover:bg-[#1e2030]")}>
              <ActorSummary actor={actor} note="관리자 전용" statuses={props.statuses} />
              <Lock aria-hidden="true" className="size-5 flex-none text-[#6b7280]" />
            </div>
          ) : (
            <Link className={cn(ROW_CLASS, props.frameClass)} href={actor.href}>
              <ActorSummary actor={actor} note="메일 확인과 답장" statuses={props.statuses} />
              <ChevronRight aria-hidden="true" className="size-5 flex-none text-[#6b7280]" />
            </Link>
          )}
        </li>
      ))}
    </RoleList>
  );
}
