import type { AgentLook } from "@/lib/admin-agents";

// 픽셀 캐릭터 한 명. 발끝이 (0, 0)이고 위쪽으로 약 34만큼 그린다.
// walking: 걷는 중(몸이 통통 튀고 다리가 번갈아 움직임), typing: 책상에서 일하는 중(팔이 움직임)
export function AgentSprite({ look, walking = false, typing = false }: { look: AgentLook; walking?: boolean; typing?: boolean }) {
  return (
    <g shapeRendering="crispEdges">
      <ellipse cx={0} cy={0} fill="#000" opacity={0.3} rx={9} ry={3.5} />
      <g className={walking ? "agent-walk" : undefined}>
        <rect className={walking ? "agent-leg-back" : undefined} fill={look.pants} height={8} width={4} x={-5} y={-8} />
        <rect className={walking ? "agent-leg-front" : undefined} fill={look.pants} height={8} width={4} x={1} y={-8} />
        <rect fill={look.shirt} height={13} width={14} x={-7} y={-20} />
        <rect fill={look.accent} height={3} width={3} x={2} y={-17} />
        <g className={typing ? "agent-typing" : undefined}>
          <rect fill={look.shirt} height={9} width={2} x={-9} y={-19} />
          <rect fill={look.shirt} height={9} width={2} x={7} y={-19} />
          {/* 팔을 몸보다 조금 어둡게 */}
          <rect fill="#000" height={9} opacity={0.2} width={2} x={-9} y={-19} />
          <rect fill="#000" height={9} opacity={0.2} width={2} x={7} y={-19} />
          <rect fill={look.skin} height={2} width={2} x={-9} y={-10} />
          <rect fill={look.skin} height={2} width={2} x={7} y={-10} />
        </g>
        <rect fill={look.skin} height={12} width={12} x={-6} y={-32} />
        <rect fill={look.hair} height={4} width={14} x={-7} y={-34} />
        <rect fill={look.hair} height={5} width={2} x={-7} y={-30} />
        <rect fill="#1b1b24" height={2} width={2} x={-3} y={-26} />
        <rect fill="#1b1b24" height={2} width={2} x={2} y={-26} />
        <rect fill="#e07a7a" height={1} width={3} x={-1} y={-22} />
      </g>
    </g>
  );
}

// HTML 안(목록·상세 화면)에서 캐릭터를 아이콘처럼 쓸 때
export function AgentAvatar({ look, className }: { look: AgentLook; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="-13 -38 26 42">
      <AgentSprite look={look} />
    </svg>
  );
}
