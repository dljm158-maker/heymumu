"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AGENTS } from "@/lib/agents.config";
import type { AgentId } from "@/lib/agents.config";
import type { AgentState, AgentStatus } from "@/components/admin/office/agent-machine";
import { LANDMARKS } from "@/components/admin/office/office-layout";
import type { LandmarkId } from "@/components/admin/office/office-layout";
import type { AgentLabels, OfficeScene } from "@/components/admin/office/office-scene";
import { cn } from "@/lib/utils";

export type AgentStatuses = Record<AgentId, AgentStatus>;

// 상태 점 색: 업무 중 초록, 이동 중 노랑, 대기·휴식 중 파랑
export const STATE_DOT_CLASS: Record<AgentState, string> = {
  SITTING_WORKING: "bg-[#2fb573]",
  WALKING: "bg-[#f2b632]",
  STANDING_IDLE: "bg-[#4a90e2]",
  RESTING: "bg-[#4a90e2]",
};

function initialStatuses(): AgentStatuses {
  return Object.fromEntries(
    AGENTS.map((agent) => [agent.id, { state: "SITTING_WORKING", activity: agent.workLines[0] }]),
  ) as AgentStatuses;
}

// 오피스와 에이전트 목록이 함께 쓰는 상태. 3D 장면이 상태가 바뀔 때마다 알려 준다.
export function useAgentStatuses() {
  const [statuses, setStatuses] = useState(initialStatuses);
  const updateStatus = useCallback((id: AgentId, status: AgentStatus) => {
    setStatuses((previous) => ({ ...previous, [id]: status }));
  }, []);
  return { statuses, updateStatus };
}

// 3D 아이소메트릭 사무실. 캐릭터(또는 이름표)를 누르면 그 에이전트의 역할 화면으로 간다.
// basePath: 캐릭터 화면이 있는 주소. fallback: 3D를 쓸 수 없을 때 대신 보일 화면.
// 말풍선은 마우스를 올리거나 키보드로 이름표를 고른 에이전트만 보인다.
export function AgentOffice({
  statuses,
  onStatus,
  basePath = "/admin",
  fallback,
}: {
  statuses: AgentStatuses;
  onStatus: (id: AgentId, status: AgentStatus) => void;
  basePath?: string;
  fallback?: ReactNode;
}) {
  const router = useRouter();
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
        const labels = new Map<AgentId, AgentLabels>();
        for (const agent of AGENTS) {
          const bubble = container.querySelector<HTMLElement>(`[data-bubble="${agent.id}"]`);
          const tag = container.querySelector<HTMLElement>(`[data-tag="${agent.id}"]`);
          if (bubble && tag) labels.set(agent.id, { bubble, tag });
        }
        const landmarks = new Map<LandmarkId, HTMLElement>();
        for (const id of Object.keys(LANDMARKS) as LandmarkId[]) {
          const element = container.querySelector<HTMLElement>(`[data-landmark="${id}"]`);
          if (element) landmarks.set(id, element);
        }
        sceneRef.current = createOfficeScene({
          container,
          canvas,
          labels,
          landmarks,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onStatus,
          onSelect: (id) => router.push(`${basePath}/${id}`),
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
  }, [basePath, onStatus, router]);

  if (phase === "failed" && fallback) return fallback;

  return (
    <div
      aria-label="AI 오피스: 에이전트들이 3D 사무실을 돌아다니며 일하는 모습(화면 연출)"
      className="relative aspect-[16/9] w-full overflow-hidden bg-[#f3f2ef] select-none max-[600px]:aspect-square"
      ref={containerRef}
      role="group"
    >
      <canvas aria-hidden="true" className="absolute inset-0 block size-full" ref={canvasRef} />

      {phase !== "ready" && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-[14px] text-[#6b6f80]" role="status">
          {phase === "loading"
            ? "사무실을 불러오는 중입니다."
            : "이 브라우저에서는 3D 화면을 표시할 수 없습니다. 아래 AI Agent Status 목록에서 에이전트를 선택해 주세요."}
        </p>
      )}

      {/* 물건 이름표 (에이전트가 아니어서 누를 수 없다) */}
      {phase !== "failed" &&
        (Object.keys(LANDMARKS) as LandmarkId[]).map((id) => (
          <span
            aria-hidden="true"
            className="pointer-events-none invisible absolute top-0 left-0 rounded-md bg-[#1b1d27]/85 px-2 py-1 text-[12px] leading-none font-bold whitespace-nowrap text-white max-[900px]:text-[10px]"
            data-landmark={id}
            key={id}
          >
            {LANDMARKS[id].label}
          </span>
        ))}

      {/* 말풍선과 이름표. 위치는 3D 장면이 매 프레임 옮긴다. */}
      {phase !== "failed" &&
        AGENTS.map((agent) => {
          const status = statuses[agent.id];
          return (
            <div className="contents" key={agent.id}>
              <span
                aria-hidden="true"
                className="pointer-events-none invisible absolute top-0 left-0 rounded-md bg-white px-2.5 py-1.5 text-[13px] leading-none font-[650] whitespace-nowrap text-[#1b1d27] shadow-[0_2px_8px_rgba(0,0,0,0.35)] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[5px] after:border-t-[6px] after:border-x-transparent after:border-t-white max-[900px]:px-1.5 max-[900px]:py-1 max-[900px]:text-[10px] max-[600px]:hidden"
                data-bubble={agent.id}
              >
                {status.activity}
              </span>
              <Link
                aria-label={`${agent.name}: ${status.activity}. 역할 화면으로 이동`}
                className="invisible absolute top-0 left-0 flex items-center gap-1.5 rounded-md bg-white/95 px-2.5 py-1.5 text-[13px] leading-none font-bold whitespace-nowrap text-[#1b1d27] shadow-[0_1px_4px_rgba(0,0,0,0.25)] hover:bg-[#fff6dc] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166] max-[900px]:gap-1 max-[900px]:px-1.5 max-[900px]:py-1 max-[900px]:text-[10px]"
                data-tag={agent.id}
                href={`${basePath}/${agent.id}`}
                onBlur={() => sceneRef.current?.setHovered(null)}
                onFocus={() => sceneRef.current?.setHovered(agent.id)}
                onPointerEnter={() => sceneRef.current?.setHovered(agent.id)}
                onPointerLeave={() => sceneRef.current?.setHovered(null)}
              >
                <span aria-hidden="true" className={cn("size-2 flex-none rounded-full", STATE_DOT_CLASS[status.state])} />
                {agent.name}
                {agent.status === "live" && basePath === "/admin" && (
                  <span aria-hidden="true" className="text-[#2f6fd6]">
                    ↗
                  </span>
                )}
              </Link>
            </div>
          );
        })}
    </div>
  );
}
