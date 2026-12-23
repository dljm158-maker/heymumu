"use client";

import type { ComponentProps } from "react";
import { findAgent } from "@/lib/agents.config";
import { RoleOffice } from "@/components/office/role-office";
import type { LinkActor } from "@/components/office/role-office";

// 오피스에 함께 서 있는 관리자 전용 에이전트와 목록에 보일 한 줄 소개 (목록에 나오는 순서)
const ADMIN_ACTOR_NOTES = [
  { id: "mail-manager", note: "메일 확인과 답장" },
  { id: "gamer", note: "게임 개발실과 개발 보고서" },
] as const;

export type AdminActor = LinkActor & { note: string };

// 관리자가 누르면 사무실을 거치지 않고 바로 그 에이전트 화면(/admin/{id})으로 간다.
export const ADMIN_ACTORS: AdminActor[] = ADMIN_ACTOR_NOTES.flatMap(({ id, note }) => {
  const agent = findAgent(id);
  if (!agent) return [];
  const { name, look, workLines, restLines } = agent;
  return [{ id, name, look, workLines, restLines, note, href: `/admin/${id}` }];
});
// 팀원에게는 같은 모습으로 보이지만 눌리지 않는다. (화면과 메일 API도 관리자만 쓸 수 있다)
export const LOCKED_ADMIN_ACTORS: AdminActor[] = ADMIN_ACTORS.map((actor) => ({ ...actor, note: "관리자 전용", href: null }));

// AI 오피스: 역할 선택 오피스에 관리자 전용 에이전트(메일관리자, 게이머)를 더한 것
export function AgentOffice({
  adminLocked = false,
  ...props
}: Omit<ComponentProps<typeof RoleOffice>, "linkActors"> & { adminLocked?: boolean }) {
  return <RoleOffice {...props} linkActors={adminLocked ? LOCKED_ADMIN_ACTORS : ADMIN_ACTORS} />;
}
