"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { OfficeRoom } from "@/lib/office-room-api";
import { findOfficeRole, OFFICE_ROLES } from "@/lib/office-roles";
import type { OfficeRoleId } from "@/lib/office-roles";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import type { FloorScene, RoomPresence } from "@/components/office/floor/floor-scene";
import { RoomInfoDialog } from "@/components/office/room-info-dialog";
import { RoomNotice } from "@/components/office/room-notice";
import { cn } from "@/lib/utils";

const badgeClass =
  "invisible absolute top-0 left-0 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[14px] leading-none font-bold whitespace-nowrap text-[#1b1d27] shadow-[0_2px_8px_rgba(0,0,0,0.28)] max-[900px]:gap-1 max-[900px]:px-2 max-[900px]:py-1 max-[900px]:text-[11px] max-[600px]:px-1.5 max-[600px]:text-[9px]";

function presenceOf(occupants: OfficeRoom[]): Record<OfficeRoleId, RoomPresence> {
  const of = (id: OfficeRoleId): RoomPresence => {
    const room = occupants.find((item) => item.role_id === id);
    return room ? (room.is_mine ? "me" : "other") : "empty";
  };
  return {
    architect: of("architect"),
    "developer-1": of("developer-1"),
    "developer-2": of("developer-2"),
    publisher: of("publisher"),
    dba: of("dba"),
  };
}

// 룸 5개와 가운데 복도가 있는 3D 사무실. 누가 있는지는 서버가 알려 준 값만 쓰고, 캐릭터의 움직임은 화면 연출이다.
// 룸이나 배지를 누르면 룸 정보 창이 열린다. 3D를 쓸 수 없거나 휴대폰이면 아래 목록으로도 같은 일을 할 수 있다.
export function OfficeFloor({ occupants }: { occupants: OfficeRoom[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<FloorScene | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const [opened, setOpened] = useState<OfficeRoleId | null>(null);
  const presence = useMemo(() => presenceOf(occupants), [occupants]);
  const presenceRef = useRef(presence);

  useEffect(() => {
    presenceRef.current = presence;
    sceneRef.current?.setPresence(presence);
  }, [presence]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    let cancelled = false;

    // Three.js는 이 화면에서만 필요하므로 그때 불러온다.
    import("@/components/office/floor/floor-scene")
      .then(({ createFloorScene }) => {
        const corridor = container.querySelector<HTMLElement>("[data-corridor]");
        if (cancelled || !corridor) return;
        const labels = new Map<OfficeRoleId, HTMLElement>();
        for (const { id } of OFFICE_ROLES) {
          const tag = container.querySelector<HTMLElement>(`[data-room="${id}"]`);
          if (tag) labels.set(id, tag);
        }
        sceneRef.current = createFloorScene({
          container,
          canvas,
          roles: OFFICE_ROLES,
          presence: presenceRef.current,
          labels,
          corridor,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onSelect: setOpened,
        });
        setPhase("ready");
      })
      .catch(() => {
        if (!cancelled) setPhase("failed");
      });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const occupantOf = (id: OfficeRoleId | null) => occupants.find((room) => room.role_id === id);

  return (
    <>
      <RoomNotice />
      <div
        aria-label="사무실: 위쪽에 룸 1~3, 가운데 복도, 아래쪽에 룸 4~5가 있는 3D 화면"
        className={cn("relative aspect-[16/9] w-full overflow-hidden bg-[#f4f2ee] select-none", phase === "failed" && "hidden")}
        ref={containerRef}
        role="group"
      >
        <canvas aria-hidden="true" className="absolute inset-0 block size-full" ref={canvasRef} />
        {phase === "loading" && (
          <p className="absolute inset-0 grid place-items-center text-[14px] text-[#6b6f80]" role="status">
            사무실을 불러오는 중입니다.
          </p>
        )}
        {/* 배지. 사람이 있으면 "역할 - 이름"으로 보인다. (휴대폰에서는 이름을 아래 목록에서 본다) 위치는 3D 장면이 매 프레임 옮긴다. */}
        <span aria-hidden="true" className={cn(badgeClass, "pointer-events-none")} data-corridor="">
          복도
        </span>
        {OFFICE_ROLES.map((role) => {
          const occupant = occupantOf(role.id);
          return (
            <button
              aria-label={`룸 ${role.room} ${role.name}: ${occupant ? (occupant.is_mine ? "내 룸" : `${occupant.name} 사용 중`) : "비어 있음"}. 룸 정보 보기`}
              className={cn(
                badgeClass,
                "cursor-pointer hover:bg-[#eaf4ff] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2f6fd6]",
                occupant?.is_mine && "ring-2 ring-[#e0a100]",
              )}
              data-presence={presence[role.id]}
              data-room={role.id}
              key={role.id}
              onBlur={() => sceneRef.current?.setHovered(null)}
              onClick={() => setOpened(role.id)}
              onFocus={() => sceneRef.current?.setHovered(role.id)}
              onPointerEnter={() => sceneRef.current?.setHovered(role.id)}
              onPointerLeave={() => sceneRef.current?.setHovered(null)}
              type="button"
            >
              <span aria-hidden="true" className={cn("size-2 flex-none rounded-full max-[600px]:size-1.5", occupant ? "bg-[#2fb573]" : "bg-[#a9aebb]")} />
              {role.shortName}
              {occupant && <span className="max-w-[9em] truncate py-0.5 max-[600px]:hidden">- {occupant.name}</span>}
              {occupant?.is_mine && <span className="text-[#8a5a00]">★</span>}
            </button>
          );
        })}
      </div>

      <ul aria-label="룸 목록" className={cn("grid gap-2 min-[701px]:grid-cols-2", phase !== "failed" && "min-[701px]:hidden")}>
        {OFFICE_ROLES.map((role) => {
          const occupant = occupantOf(role.id);
          return (
            <li key={role.id}>
              <button
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg bg-white/8 px-3 py-2.5 text-left hover:bg-white/14 focus-visible:outline-2 focus-visible:outline-[#ffd166]"
                onClick={() => setOpened(role.id)}
                type="button"
              >
                <span className="size-11 flex-none overflow-hidden rounded-full bg-[#2a2d40]">
                  <AgentAvatar className="size-full" look={role.look} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold">
                    룸 {role.room} · {role.name}
                  </span>
                  <span className="flex items-center gap-1.5 text-[13px] text-[#c3c7d6]">
                    <span aria-hidden="true" className={cn("size-2 flex-none rounded-full", occupant ? "bg-[#2fb573]" : "bg-[#8a90a0]")} />
                    {occupant ? `${occupant.name}${occupant.is_mine ? " (나)" : ""}` : "비어 있음"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <RoomInfoDialog occupant={occupantOf(opened)} onClose={() => setOpened(null)} role={findOfficeRole(opened) ?? null} />
    </>
  );
}
