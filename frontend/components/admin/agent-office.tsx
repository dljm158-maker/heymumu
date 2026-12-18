"use client";

import { useEffect, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ADMIN_AGENTS, OFFICE_AISLE_Y, OFFICE_SPOTS } from "@/lib/admin-agents";
import type { AdminAgent, AdminAgentId, OfficeSpot } from "@/lib/admin-agents";
import { AgentSprite } from "@/components/admin/agent-sprite";

// ───────────── 자율 이동 (화면 연출) ─────────────

export type AgentState = {
  x: number;
  y: number;
  activity: string;
  moving: boolean;
  travelMs: number;
};

const MS_PER_TILE = 420; // 한 칸 걷는 시간
const WORK_MIN_MS = 3500;
const WORK_MAX_MS = 7500;

type Point = { x: number; y: number };

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function activityAt(agent: AdminAgent, spot: OfficeSpot): string {
  return spot.activity ?? pick(agent.tasks);
}

// 책상·가구를 뚫고 지나가지 않게 '앞쪽 통로로 나와서 → 옆으로 걷고 → 목적지로 들어가는' 길을 만든다.
function routeBetween(from: Point, to: Point): Point[] {
  const route = [
    { x: from.x, y: OFFICE_AISLE_Y },
    { x: to.x, y: OFFICE_AISLE_Y },
    { x: to.x, y: to.y },
  ];
  let previous = from;
  return route.filter((point) => {
    const keep = Math.hypot(point.x - previous.x, point.y - previous.y) > 0.01;
    if (keep) previous = point;
    return keep;
  });
}

function initialStates(): Record<AdminAgentId, AgentState> {
  return Object.fromEntries(
    ADMIN_AGENTS.map((agent) => {
      const desk = OFFICE_SPOTS[agent.id][0];
      return [agent.id, { x: desk.x, y: desk.y, activity: agent.tasks[0], moving: false, travelMs: 0 }];
    }),
  ) as Record<AdminAgentId, AgentState>;
}

// 에이전트마다 '일하기 → 다음 자리 고르기 → 걸어가기 → 도착해서 일하기'를 반복한다.
// 책상이 아니면 절반 확률로 책상으로 돌아간다. 실제 작업은 하지 않는다.
export function useAgentOffice(): Record<AdminAgentId, AgentState> {
  const [states, setStates] = useState(initialStates);

  useEffect(() => {
    const timers: number[] = [];
    const later = (ms: number, run: () => void) => {
      timers.push(window.setTimeout(run, ms));
    };

    ADMIN_AGENTS.forEach((agent, index) => {
      const spots = OFFICE_SPOTS[agent.id];
      let current = spots[0];

      // 길(route)의 점을 하나씩 걸어간 뒤, 마지막 점에 도착하면 그 자리의 일을 한다.
      const walk = (route: Point[], from: Point, destination: OfficeSpot) => {
        const [step, ...rest] = route;
        if (!step) {
          setStates((previous) => ({
            ...previous,
            [agent.id]: { ...previous[agent.id], activity: activityAt(agent, destination), moving: false },
          }));
          later(WORK_MIN_MS + Math.random() * (WORK_MAX_MS - WORK_MIN_MS), moveNext);
          return;
        }
        const travelMs = Math.max(250, Math.hypot(step.x - from.x, step.y - from.y) * MS_PER_TILE);
        setStates((previous) => ({
          ...previous,
          [agent.id]: { x: step.x, y: step.y, activity: "이동 중", moving: true, travelMs },
        }));
        later(travelMs, () => walk(rest, step, destination));
      };

      const moveNext = () => {
        const others = spots.filter((spot) => spot.id !== current.id);
        const next = current.id !== "desk" && Math.random() < 0.5 ? spots[0] : pick(others);
        const from = current;
        current = next;
        walk(routeBetween(from, next), from, next);
      };

      later(1800 + index * 1600, moveNext);
    });

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  return states;
}

// ───────────── 그리기: 앞에서 비스듬히 내려다본 가로로 긴 사무실 ─────────────
// x: 오른쪽, y: 안쪽(0)에서 앞쪽(ROOM_D)으로, z: 위쪽. 앞으로 올수록 화면에서 조금 왼쪽·아래로 내려온다.

const ROOM_W = 20;
const ROOM_D = 5;
const WALL_H = 96;
const STEP_X = 44; // x 한 칸의 화면 너비
const DEPTH_X = -10; // y 한 칸 앞으로 올 때 화면 x 이동
const DEPTH_Y = 16; // y 한 칸 앞으로 올 때 화면 y 이동
const ORIGIN_X = ROOM_D * -DEPTH_X + 24;
const ORIGIN_Y = WALL_H + 30;
const VIEW_W = ROOM_W * STEP_X + ROOM_D * -DEPTH_X + 48;
const VIEW_H = ORIGIN_Y + ROOM_D * DEPTH_Y + 36;

// 바닥 좌표(x, y)와 높이(z) → 화면 좌표
function iso(x: number, y: number, z = 0): [number, number] {
  return [ORIGIN_X + x * STEP_X + y * DEPTH_X, ORIGIN_Y + y * DEPTH_Y - z];
}

function points(...corners: [number, number][]): string {
  return corners.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ");
}

type BoxColors = { top: string; front: string; side: string };

// 바닥 위 직육면체. 보이는 면은 윗면, 앞면(y = y + d), 오른쪽 옆면(x = x + w) 세 개다.
function Box({
  x,
  y,
  w,
  d,
  h,
  z = 0,
  colors,
}: {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  z?: number;
  colors: BoxColors;
}) {
  const top = z + h;
  return (
    <g>
      <polygon fill={colors.side} points={points(iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, top), iso(x + w, y, top))} />
      <polygon fill={colors.front} points={points(iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, top), iso(x, y + d, top))} />
      <polygon fill={colors.top} points={points(iso(x, y, top), iso(x + w, y, top), iso(x + w, y + d, top), iso(x, y + d, top))} />
    </g>
  );
}

const WOOD: BoxColors = { top: "#a7774f", front: "#7a5536", side: "#8d6342" };
const METAL: BoxColors = { top: "#5c6382", front: "#3d4360", side: "#4a5172" };
const DARK: BoxColors = { top: "#2c3047", front: "#1c1f30", side: "#23273b" };
const CHAIR: BoxColors = { top: "#3f4566", front: "#2a2e47", side: "#333858" };

// 책상(모니터 2대·키보드). 의자는 캐릭터 앞에 그려야 앉은 것처럼 보이므로 따로 둔다.
function Desk({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Box colors={WOOD} d={1} h={20} w={2} x={x} y={y} />
      <Box colors={DARK} d={0.12} h={20} w={0.75} x={x + 0.15} y={y + 0.15} z={20} />
      <Box colors={DARK} d={0.12} h={20} w={0.75} x={x + 1.05} y={y + 0.15} z={20} />
      <polygon
        className="office-glow"
        fill="#5ee6c0"
        points={points(iso(x + 0.22, y + 0.27, 23), iso(x + 0.83, y + 0.27, 23), iso(x + 0.83, y + 0.27, 37), iso(x + 0.22, y + 0.27, 37))}
      />
      <polygon
        fill="#7fb6ff"
        points={points(iso(x + 1.12, y + 0.27, 23), iso(x + 1.73, y + 0.27, 23), iso(x + 1.73, y + 0.27, 37), iso(x + 1.12, y + 0.27, 37))}
      />
      <Box colors={METAL} d={0.25} h={2} w={0.9} x={x + 0.55} y={y + 0.6} z={20} />
    </g>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  const [px, py] = iso(x + 0.25, y + 0.25, 16);
  return (
    <g>
      <Box colors={{ top: "#c8794a", front: "#93512d", side: "#a85f37" }} d={0.5} h={12} w={0.5} x={x} y={y} />
      <circle cx={px} cy={py - 4} fill="#3fae6a" r={11} />
      <circle cx={px - 7} cy={py - 12} fill="#52c47d" r={8} />
      <circle cx={px + 6} cy={py - 14} fill="#2f9358" r={7} />
    </g>
  );
}

// 바닥에 놓인 물건과 캐릭터를 앞뒤 순서대로 그리기 위한 항목 (depth가 클수록 앞 = 나중에 그림)
type Drawable = { key: string; depth: number; node: ReactNode };

function furniture(): Drawable[] {
  const books = [18, 40, 62].flatMap((z) =>
    ["#ff8fab", "#7fb6ff", "#ffd166", "#5ee6c0"].map((color, index) => (
      <Box colors={{ top: color, front: color, side: color }} d={0.06} h={14} key={`${z}-${color}`} w={0.32} x={0.8 + index * 0.5} y={0.45} z={z} />
    )),
  );
  return [
    // 뒷벽에 붙은 것들
    { key: "shelf", depth: 0.45, node: <Box colors={WOOD} d={0.45} h={78} w={2.3} x={0.6} y={0} /> },
    { key: "books", depth: 0.5, node: <g>{books}</g> },
    { key: "coffee-counter", depth: 0.7, node: <Box colors={METAL} d={0.7} h={24} w={1.6} x={4} y={0} /> },
    {
      key: "coffee-machine",
      depth: 0.72,
      node: <Box colors={{ top: "#ff6b6b", front: "#b94444", side: "#d45555" }} d={0.45} h={18} w={0.5} x={4.2} y={0.1} z={24} />,
    },
    { key: "server", depth: 0.6, node: <Box colors={DARK} d={0.6} h={70} w={0.8} x={11.2} y={0} /> },
    {
      key: "server-lights",
      depth: 0.61,
      node: (
        <g className="office-blink">
          {[20, 32, 44, 56].map((z, index) => {
            const [px, py] = iso(11.6, 0.6, z);
            return <rect fill={index === 1 ? "#ff6b6b" : "#5ee6c0"} height={3} key={z} width={14} x={px - 7} y={py} />;
          })}
        </g>
      ),
    },
    { key: "printer", depth: 0.8, node: <Box colors={{ top: "#dfe3ee", front: "#a3a9bd", side: "#bcc2d4" }} d={0.6} h={22} w={0.9} x={17.2} y={0.2} /> },
    { key: "mailbox", depth: 0.8, node: <Box colors={{ top: "#ffd166", front: "#c9962f", side: "#e0aa3e" }} d={0.6} h={30} w={0.8} x={18.6} y={0.2} /> },
    { key: "plant-a", depth: 0.55, node: <Plant x={3.2} y={0.1} /> },
    { key: "plant-b", depth: 0.6, node: <Plant x={12.4} y={0.1} /> },
    // 책상과 의자 (의자는 앉은 캐릭터보다 앞)
    { key: "desk-mail", depth: 2.4, node: <Desk x={6} y={1.4} /> },
    { key: "desk-content", depth: 2.4, node: <Desk x={13} y={1.4} /> },
    { key: "chair-mail", depth: 3, node: <Box colors={CHAIR} d={0.5} h={10} w={0.6} x={6.7} y={2.5} /> },
    { key: "chair-content", depth: 3, node: <Box colors={CHAIR} d={0.5} h={10} w={0.6} x={13.7} y={2.5} /> },
    // 앞쪽: 회의 공간과 휴게 공간
    { key: "rug", depth: -1, node: <polygon fill="#3a3355" opacity={0.8} points={points(iso(8.8, 3.5), iso(12.2, 3.5), iso(12.2, 4.9), iso(8.8, 4.9))} /> },
    { key: "meeting-table", depth: 4.6, node: <Box colors={WOOD} d={0.9} h={16} w={2} x={9.5} y={3.7} /> },
    { key: "sofa", depth: 4.7, node: <Box colors={{ top: "#6f5bb5", front: "#4b3d84", side: "#5a4a9c" }} d={0.7} h={14} w={2.4} x={16.4} y={4} /> },
    { key: "plant-c", depth: 4.8, node: <Plant x={19.3} y={4.2} /> },
    { key: "plant-d", depth: 4.8, node: <Plant x={0.3} y={4.2} /> },
  ];
}

function SpeechBubble({ text, moving }: { text: string; moving: boolean }) {
  const width = text.length * 11 + 16;
  const fill = moving ? "#2a2d40" : "#f5f6fb";
  return (
    <g pointerEvents="none" transform="translate(0 -66)">
      <rect fill={fill} height={20} rx={4} stroke="#15161f" strokeWidth={1.5} width={width} x={-width / 2} y={0} />
      <polygon fill={fill} points="-4,19 4,19 0,25" stroke="#15161f" strokeWidth={1.5} />
      <rect fill={fill} height={3} width={9} x={-4.5} y={17.5} />
      <text fill={moving ? "#c9ccda" : "#15161f"} fontSize={11} fontWeight={700} textAnchor="middle" x={0} y={14}>
        {text}
      </text>
    </g>
  );
}

function OfficeAgent({ agent, state }: { agent: AdminAgent; state: AgentState }) {
  const router = useRouter();
  const [px, py] = iso(state.x, state.y);
  const href = `/admin/${agent.id}`;
  const atDesk = !state.moving && agent.tasks.includes(state.activity);

  function handleKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      router.push(href);
    }
  }

  return (
    <g
      aria-label={`${agent.name}: ${state.activity}. 눌러서 상세 화면으로 이동`}
      className="cursor-pointer outline-none transition-transform ease-linear focus-visible:[&_.agent-ring]:opacity-100 motion-reduce:transition-none"
      onClick={() => router.push(href)}
      onKeyDown={handleKeyDown}
      role="link"
      style={{ transform: `translate(${px}px, ${py}px)`, transitionDuration: `${state.moving ? state.travelMs : 0}ms` }}
      tabIndex={0}
    >
      <ellipse className="agent-ring" cx={0} cy={0} fill="none" opacity={0} rx={16} ry={6} stroke="#ffd166" strokeWidth={2} />
      <g transform="scale(1.25)">
        <AgentSprite look={agent.look} typing={atDesk} walking={state.moving} />
      </g>
      <SpeechBubble moving={state.moving} text={state.activity} />
      <text fill="#f5f6fb" fontSize={11} fontWeight={700} paintOrder="stroke" stroke="#15161f" strokeWidth={3} textAnchor="middle" y={15}>
        {agent.name}
      </text>
    </g>
  );
}

// 숫자 카드 자리에 들어가는 AI 오피스. 캐릭터를 누르면 그 에이전트 상세 화면으로 간다.
export function AgentOffice({ states }: { states: Record<AdminAgentId, AgentState> }) {
  const floorTiles: ReactNode[] = [];
  for (let x = 0; x < ROOM_W; x += 1) {
    for (let y = 0; y < ROOM_D; y += 1) {
      floorTiles.push(
        <polygon
          fill={(x + y) % 2 === 0 ? "#2b2f45" : "#31364f"}
          key={`${x}-${y}`}
          points={points(iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1))}
          stroke="#252839"
          strokeWidth={0.5}
        />,
      );
    }
  }

  const drawables: Drawable[] = [
    ...furniture(),
    ...ADMIN_AGENTS.map((agent) => ({
      key: agent.id,
      depth: states[agent.id].y,
      node: <OfficeAgent agent={agent} state={states[agent.id]} />,
    })),
  ].sort((a, b) => a.depth - b.depth);

  const [textX, textY] = iso(7.2, 0, 74);

  return (
    <svg
      aria-label="AI 오피스: 에이전트들이 사무실을 돌아다니며 일하는 모습(화면 연출)"
      className="block h-auto w-full select-none"
      role="group"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
    >
      <rect fill="#15161f" height={VIEW_H} width={VIEW_W} />

      {/* 뒷벽과 왼쪽 벽 */}
      <polygon fill="#454b6c" points={points(iso(0, 0), iso(ROOM_W, 0), iso(ROOM_W, 0, WALL_H), iso(0, 0, WALL_H))} />
      <polygon fill="#3a3f5c" points={points(iso(0, 0), iso(0, ROOM_D), iso(0, ROOM_D, WALL_H), iso(0, 0, WALL_H))} />
      <polygon fill="#2a2e45" points={points(iso(0, ROOM_D, WALL_H), iso(0, 0, WALL_H), iso(ROOM_W, 0, WALL_H), iso(ROOM_W, 0, WALL_H + 6), iso(0, 0, WALL_H + 6), iso(0, ROOM_D, WALL_H + 6))} />

      {/* 창문, 화이트보드, 간판 */}
      <polygon className="office-glow" fill="#7fb6ff" opacity={0.5} points={points(iso(6, 0, 26), iso(8.4, 0, 26), iso(8.4, 0, 64), iso(6, 0, 64))} />
      <polygon fill="#7fb6ff" opacity={0.4} points={points(iso(19.2, 0, 40), iso(19.9, 0, 40), iso(19.9, 0, 84), iso(19.2, 0, 84))} />
      <polygon fill="#f5f6fb" points={points(iso(13.6, 0, 36), iso(16.4, 0, 36), iso(16.4, 0, 80), iso(13.6, 0, 80))} />
      {[0, 1, 2].map((row) => (
        <polygon
          fill={["#ff8fab", "#4fb3ff", "#5ee6c0"][row]}
          key={row}
          points={points(iso(13.9, 0, 68 - row * 11), iso(15.6 - row * 0.4, 0, 68 - row * 11), iso(15.6 - row * 0.4, 0, 71 - row * 11), iso(13.9, 0, 71 - row * 11))}
        />
      ))}
      <text fill="#ff8fab" fontSize={18} fontWeight={800} letterSpacing={3} textAnchor="middle" x={textX} y={textY}>
        AI OFFICE
      </text>

      {floorTiles}
      {drawables.map((item) => (
        <g key={item.key}>{item.node}</g>
      ))}
    </svg>
  );
}
