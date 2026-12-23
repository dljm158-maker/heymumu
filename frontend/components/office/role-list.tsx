"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Sofa } from "lucide-react";
import { OFFICE_ROLES } from "@/lib/office-roles";
import type { OfficeRoleId } from "@/lib/office-roles";
import { takenRoom, useMyOfficeRole, useOfficeRoomStore } from "@/lib/stores/office-room-store";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import type { OfficeActor } from "@/components/admin/office/agent-machine";
import { STATE_DOT_CLASS, statusOf, useEnterOffice } from "@/components/office/role-office";
import type { AgentStatuses } from "@/components/office/role-office";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const ROW_CLASS =
  "flex w-full items-center gap-4 bg-[#f8f9fa] px-3.5 py-3 text-left transition-colors hover:bg-[#eceef3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] dark:bg-[#1e2030] dark:hover:bg-[#2a2d40]";

// 목록 한 줄의 얼굴, 이름, 지금 하는 일
export function ActorSummary({ actor, statuses, note }: { actor: OfficeActor; statuses: AgentStatuses; note: string }) {
  const status = statusOf(statuses, actor);
  return (
    <>
      <span className="grid size-14 flex-none place-items-center overflow-hidden bg-[#e4e8f0] dark:bg-[#2a2d40]">
        <AgentAvatar className="size-full" look={actor.look} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-[18px] font-bold">{actor.name}</span>
          <span className="text-[13px] text-[#6b7280] dark:text-[#a3a7ba]">{note}</span>
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-[14px] text-[#586273] dark:text-[#a3a7ba]">
          <span aria-hidden="true" className={cn("size-2 flex-none rounded-full", STATE_DOT_CLASS[status.state])} />
          <span aria-live="off">{status.activity}</span>
        </span>
      </span>
    </>
  );
}

// 3D 오피스와 같은 순서로 쓰는 2D 목록: 역할을 누르면 그 아래에 "사무실로 이동"이 나온다.
// children: 역할과 라운지 사이에 넣을 줄 (관리자 화면의 메일관리자)
export function RoleList({
  statuses,
  selected,
  onSelect,
  frameClass,
  children,
}: {
  statuses: AgentStatuses;
  selected: OfficeRoleId | null;
  onSelect: (id: OfficeRoleId | null) => void;
  frameClass: string;
  children?: ReactNode;
}) {
  const enterOffice = useEnterOffice();
  const rooms = useOfficeRoomStore((state) => state.rooms);
  const entering = useOfficeRoomStore((state) => state.entering);
  const myRole = useMyOfficeRole();
  return (
    <ul className="flex flex-col gap-3">
      {OFFICE_ROLES.map((role) => {
        const open = selected === role.id;
        const taken = takenRoom(rooms, role.id);
        return (
          <li className={frameClass} key={role.id}>
            <button
              aria-disabled={taken !== undefined}
              aria-expanded={open}
              className={cn(ROW_CLASS, taken ? "cursor-not-allowed" : "cursor-pointer", open && "bg-[#fff6dc] dark:bg-[#3a3520]")}
              onClick={() => onSelect(open ? null : role.id)}
              type="button"
            >
              <ActorSummary actor={role} note={role.work} statuses={statuses} />
              {taken && (
                <span className="max-w-[40%] flex-none rounded bg-[#5c6170] px-2 py-1.5 text-center text-[13px] font-bold text-white">
                  사용 중 · {taken.name}
                </span>
              )}
              {myRole?.id === role.id && (
                <span className="flex-none rounded bg-[#8a5a00] px-2 py-1.5 text-[13px] font-bold text-white">★ 내 룸</span>
              )}
            </button>
            {open && (
              <div className="bg-[#fff6dc] px-3.5 pb-3 dark:bg-[#3a3520]">
                <Button className="h-11 w-full text-[15px]" disabled={entering} onClick={() => enterOffice(role.id)}>
                  {entering ? "들어가는 중..." : "사무실로 이동 →"}
                </Button>
              </div>
            )}
          </li>
        );
      })}
      {children}
      <li>
        <Link className={cn(ROW_CLASS, frameClass)} href="/lounge">
          <span className="grid size-14 flex-none place-items-center bg-[#5b3a7a] text-white">
            <Sofa aria-hidden="true" className="size-7" />
          </span>
          <span className="min-w-0 flex-1 text-[18px] font-bold">공용 라운지</span>
          <ChevronRight aria-hidden="true" className="size-5 flex-none text-[#6b7280]" />
        </Link>
      </li>
    </ul>
  );
}
