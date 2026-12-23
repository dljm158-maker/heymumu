"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { OFFICE_ROLES } from "@/lib/office-roles";
import type { OfficeRoleId } from "@/lib/office-roles";
import { enterRoom, ROOM_TAKEN_MESSAGE, showRoomNotice, takenRoom, useMyOfficeRole, useOfficeRoomStore } from "@/lib/stores/office-room-store";
import type { AgentState, AgentStatus, OfficeActor } from "@/components/admin/office/agent-machine";
import { LANDMARKS } from "@/components/admin/office/office-layout";
import type { LandmarkId, OfficeActorId } from "@/components/admin/office/office-layout";
import type { AgentLabels, OfficeScene } from "@/components/admin/office/office-scene";
import { RoomNotice } from "@/components/office/room-notice";
import { cn } from "@/lib/utils";

// 역할 선택 외에 오피스에 함께 세울 사람. 누르면 href로 바로 간다. href가 null이면 보이기만 하고 눌리지 않는다. (메일관리자, 게이머)
export type LinkActor = OfficeActor & { href: string | null };
export type AgentStatuses = Partial<Record<OfficeActorId, AgentStatus>>;

const NO_LINK_ACTORS: LinkActor[] = [];

// 상태 점 색: 업무 중 초록, 이동 중 노랑, 대기·휴식 중 파랑
export const STATE_DOT_CLASS: Record<AgentState, string> = {
  SITTING_WORKING: "bg-[#2fb573]",
  WALKING: "bg-[#f2b632]",
  STANDING_IDLE: "bg-[#4a90e2]",
  RESTING: "bg-[#4a90e2]",
};

export function statusOf(statuses: AgentStatuses, actor: OfficeActor): AgentStatus {
  return statuses[actor.id] ?? { state: "SITTING_WORKING", activity: actor.workLines[0] };
}

// 3D 오피스와 2D 목록이 함께 쓰는 상태: 지금 하는 일(화면 연출)과 누른 역할. 다른 사람이 쓰는 역할은 고를 수 없다.
export function useRoleOffice() {
  const [statuses, setStatuses] = useState<AgentStatuses>({});
  const [picked, setPicked] = useState<OfficeRoleId | null>(null);
  const taken = useOfficeRoomStore((state) => takenRoom(state.rooms, picked) !== undefined);
  const selected = taken ? null : picked; // 고르고 있는 사이에 다른 사람이 들어간 경우
  const setSelected = useCallback((id: OfficeRoleId | null) => {
    const refused = takenRoom(useOfficeRoomStore.getState().rooms, id) !== undefined;
    setPicked(refused ? null : id);
    showRoomNotice(refused ? ROOM_TAKEN_MESSAGE : "");
  }, []);
  const updateStatus = useCallback((id: OfficeActorId, status: AgentStatus) => {
    setStatuses((previous) => ({ ...previous, [id]: status }));
  }, []);
  return { statuses, updateStatus, selected, setSelected };
}

// "사무실로 이동": 고른 룸에 들어가고, 들어갔을 때만 사무실로 간다.
export function useEnterOffice() {
  const router = useRouter();
  return async (roleId: OfficeRoleId) => {
    if (await enterRoom(roleId)) router.push("/office");
  };
}

const tagClass =
  "invisible absolute top-0 left-0 flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1.5 text-[13px] leading-none font-bold whitespace-nowrap text-[#1b1d27] shadow-[0_1px_4px_rgba(0,0,0,0.25)] hover:bg-[#fff6dc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] max-[900px]:gap-1 max-[900px]:px-1.5 max-[900px]:py-1 max-[900px]:text-[10px]";
const landmarkClass =
  "invisible absolute top-0 left-0 rounded-md bg-[#1b1d27]/85 px-2 py-1 text-[12px] leading-none font-bold whitespace-nowrap text-white max-[900px]:text-[10px]";

// 역할을 고르는 3D 오피스. 역할 캐릭터(또는 이름표)를 누르면 머리 위에 "사무실로 이동" 버튼이 뜬다.
// 가운데 테이블을 누르면 공용 라운지로 간다. 메일이나 관리자 정보는 모르고, 필요한 사람은 linkActors로 받는다.
export function RoleOffice({
  statuses,
  onStatus,
  selected,
  onSelect,
  linkActors = NO_LINK_ACTORS,
}: {
  statuses: AgentStatuses;
  onStatus: (id: OfficeActorId, status: AgentStatus) => void;
  selected: OfficeRoleId | null;
  onSelect: (id: OfficeRoleId | null) => void;
  linkActors?: LinkActor[];
}) {
  const router = useRouter();
  const enterOffice = useEnterOffice();
  const rooms = useOfficeRoomStore((state) => state.rooms);
  const entering = useOfficeRoomStore((state) => state.entering);
  const myRole = useMyOfficeRole();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<OfficeScene | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    let cancelled = false;

    // Three.js는 이 화면에서만 필요하므로 그때 불러온다.
    import("@/components/admin/office/office-scene")
      .then(({ createOfficeScene }) => {
        if (cancelled) return;
        const actors: OfficeActor[] = [...OFFICE_ROLES, ...linkActors];
        const labels = new Map<OfficeActorId, AgentLabels>();
        for (const { id } of actors) {
          const bubble = container.querySelector<HTMLElement>(`[data-bubble="${id}"]`);
          const tag = container.querySelector<HTMLElement>(`[data-tag="${id}"]`);
          const action = container.querySelector<HTMLElement>(`[data-action="${id}"]`);
          if (bubble && tag) labels.set(id, { bubble, tag, action });
        }
        const landmarks = new Map<LandmarkId, HTMLElement>();
        for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
          const element = container.querySelector<HTMLElement>(`[data-landmark="${id}"]`);
          if (element) landmarks.set(id, element);
        }
        sceneRef.current = createOfficeScene({
          container,
          canvas,
          actors,
          labels,
          landmarks,
          lockedIds: linkActors.filter((actor) => actor.href === null).map((actor) => actor.id),
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onStatus,
          onSelect: (id) => {
            const link = linkActors.find((actor) => actor.id === id);
            if (link?.href) router.push(link.href);
            else onSelect(OFFICE_ROLES.find((role) => role.id === id)?.id ?? null);
          },
          onTable: () => router.push("/lounge"),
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
  }, [linkActors, onSelect, onStatus, router]);

  useEffect(() => {
    sceneRef.current?.setSelected(selected);
  }, [phase, selected]);

  // 이름표에 마우스를 올리거나 키보드로 고르면 그 캐릭터를 강조한다.
  const hoverProps = (id: OfficeActorId) => ({
    onBlur: () => sceneRef.current?.setHovered(null),
    onFocus: () => sceneRef.current?.setHovered(id),
    onPointerEnter: () => sceneRef.current?.setHovered(id),
    onPointerLeave: () => sceneRef.current?.setHovered(null),
  });

  const bubble = (actor: OfficeActor) => (
    <span
      aria-hidden="true"
      className="pointer-events-none invisible absolute top-0 left-0 rounded-md bg-white px-2.5 py-1.5 text-[13px] leading-none font-[650] whitespace-nowrap text-[#1b1d27] shadow-[0_2px_8px_rgba(0,0,0,0.35)] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[5px] after:border-t-[6px] after:border-x-transparent after:border-t-white max-[900px]:px-1.5 max-[900px]:py-1 max-[900px]:text-[10px] max-[600px]:hidden"
      data-bubble={actor.id}
    >
      {statusOf(statuses, actor).activity}
    </span>
  );
  const dot = (actor: OfficeActor) => (
    <span aria-hidden="true" className={cn("size-2 flex-none rounded-full", STATE_DOT_CLASS[statusOf(statuses, actor).state])} />
  );

  return (
    <div
      aria-label="AI 오피스: 역할 캐릭터들이 3D 사무실을 돌아다니며 일하는 모습(화면 연출)"
      className="relative aspect-[16/9] w-full overflow-hidden bg-[#f3f2ef] select-none max-[600px]:aspect-square"
      ref={containerRef}
      role="group"
    >
      <RoomNotice />
      <canvas aria-hidden="true" className="absolute inset-0 block size-full" ref={canvasRef} />

      {phase !== "ready" && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-[14px] text-[#6b6f80]" role="status">
          {phase === "loading"
            ? "사무실을 불러오는 중입니다."
            : "이 브라우저에서는 3D 화면을 표시할 수 없습니다. 아래 목록에서 역할을 골라 주세요."}
        </p>
      )}

      {/* 이름표, 말풍선, 버튼. 위치는 3D 장면이 매 프레임 옮긴다. */}
      {phase !== "failed" && (
        <>
          <span aria-hidden="true" className={cn(landmarkClass, "pointer-events-none")} data-landmark="mailbox">
            {LANDMARKS.mailbox.label}
          </span>
          <Link
            className={cn(
              landmarkClass,
              "bg-[#5b3a7a] px-2.5 py-1.5 hover:bg-[#744c9b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]",
            )}
            data-landmark="lounge"
            href="/lounge"
          >
            {LANDMARKS.lounge.label}
          </Link>
          {OFFICE_ROLES.map((role) => {
            const taken = takenRoom(rooms, role.id);
            return (
              <div className="contents" key={role.id}>
                {bubble(role)}
                <button
                  aria-disabled={taken !== undefined}
                  aria-expanded={selected === role.id}
                  aria-label={`${role.name}: ${role.work}${taken ? `. 사용 중, ${taken.name}` : myRole?.id === role.id ? ". 내 룸" : ""}`}
                  className={cn(tagClass, taken ? "cursor-not-allowed bg-white/85 text-[#6b6f80] hover:bg-white/85" : "cursor-pointer")}
                  data-tag={role.id}
                  onClick={() => onSelect(role.id)}
                  type="button"
                  {...hoverProps(role.id)}
                >
                  {dot(role)}
                  {role.name}
                  {taken && <span className="rounded bg-[#6b6f80] px-1.5 py-0.5 text-[11px] text-white max-[900px]:text-[9px]">사용 중 · {taken.name}</span>}
                  {myRole?.id === role.id && <span className="rounded bg-[#8a5a00] px-1.5 py-0.5 text-[11px] text-white max-[900px]:text-[9px]">내 룸</span>}
                </button>
                <button
                  aria-label={`${role.name} 역할로 사무실로 이동`}
                  className="invisible absolute top-0 left-0 z-10 cursor-pointer rounded-lg bg-[#1b1d27] px-3.5 py-2.5 text-[14px] leading-none font-bold whitespace-nowrap text-white shadow-[0_3px_12px_rgba(0,0,0,0.4)] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[6px] after:border-t-[7px] after:border-x-transparent after:border-t-[#1b1d27] hover:bg-[#3a3e55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] max-[600px]:text-[13px]"
                  data-action={role.id}
                  disabled={entering}
                  onClick={() => enterOffice(role.id)}
                  type="button"
                >
                  {entering ? "들어가는 중..." : "사무실로 이동 →"}
                </button>
              </div>
            );
          })}
          {linkActors.map((actor) => (
            <div className="contents" key={actor.id}>
              {bubble(actor)}
              {actor.href === null ? (
                <span
                  className={cn(tagClass, "cursor-not-allowed bg-white/80 text-[#6b6f80] hover:bg-white/80")}
                  data-tag={actor.id}
                  title="관리자만 쓸 수 있어요"
                  {...hoverProps(actor.id)}
                >
                  {dot(actor)}
                  {actor.name}
                  <Lock aria-hidden="true" className="size-3 flex-none" />
                  <span className="sr-only">(관리자 전용)</span>
                </span>
              ) : (
                <Link
                  aria-label={`${actor.name}: ${statusOf(statuses, actor).activity}. 역할 화면으로 이동`}
                  className={tagClass}
                  data-tag={actor.id}
                  href={actor.href}
                  {...hoverProps(actor.id)}
                >
                  {dot(actor)}
                  {actor.name}
                  <span aria-hidden="true" className="text-[#2f6fd6]">
                    ↗
                  </span>
                </Link>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
