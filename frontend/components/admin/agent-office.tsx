"use client";

import type { ComponentProps } from "react";
import { AGENTS } from "@/lib/agents.config";
import { RoleOffice } from "@/components/office/role-office";
import type { LinkActor } from "@/components/office/role-office";

// 오피스에 함께 서 있는 메일관리자. 관리자가 누르면 바로 메일 화면으로 간다.
export const MAIL_MANAGERS: LinkActor[] = AGENTS.filter((agent) => agent.id === "mail-manager").map(
  ({ name, look, workLines, restLines }) => ({ id: "mail-manager", name, look, workLines, restLines, href: "/admin/mail-manager" }),
);
// 팀원에게는 같은 모습으로 보이지만 눌리지 않는다. (메일 화면과 메일 API도 관리자만 쓸 수 있다)
export const LOCKED_MAIL_MANAGERS: LinkActor[] = MAIL_MANAGERS.map((actor) => ({ ...actor, href: null }));

// AI 오피스: 역할 선택 오피스에 메일관리자를 더한 것
export function AgentOffice({
  mailLocked = false,
  ...props
}: Omit<ComponentProps<typeof RoleOffice>, "linkActors"> & { mailLocked?: boolean }) {
  return <RoleOffice {...props} linkActors={mailLocked ? LOCKED_MAIL_MANAGERS : MAIL_MANAGERS} />;
}
