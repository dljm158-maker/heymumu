"use client";

import type { ComponentProps } from "react";
import { AGENTS } from "@/lib/agents.config";
import { RoleOffice } from "@/components/office/role-office";
import type { LinkActor } from "@/components/office/role-office";

// 관리자 화면의 오피스에만 나오는 메일관리자. 누르면 바로 메일 화면으로 간다.
export const MAIL_MANAGERS: LinkActor[] = AGENTS.filter((agent) => agent.id === "mail-manager").map(
  ({ name, look, workLines, restLines }) => ({ id: "mail-manager", name, look, workLines, restLines, href: "/admin/mail-manager" }),
);

// 관리자 화면의 AI 오피스: 역할 선택 오피스에 메일관리자를 더한 것
export function AgentOffice(props: Omit<ComponentProps<typeof RoleOffice>, "linkActors">) {
  return <RoleOffice {...props} linkActors={MAIL_MANAGERS} />;
}
