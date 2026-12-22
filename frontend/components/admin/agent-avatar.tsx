import type { AgentLook } from "@/lib/agents.config";

// 목록·역할 화면에서 쓰는 둥근 상반신 아이콘. 3D 사무실 캐릭터와 같은 색·머리 모양을 쓴다.
export function AgentAvatar({ look, className }: { look: AgentLook; className?: string }) {
  const longHair = look.hairStyle === "bob" || look.hairStyle === "long";
  const hairBottom = look.hairStyle === "long" ? 62 : 48;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 80 80">
      {longHair && <rect fill={look.hair} height={hairBottom - 12} rx={18} width={42} x={19} y={12} />}
      <path d="M12 80c0-17 11-25 28-25s28 8 28 25z" fill={look.top} />
      {look.cardigan ? <path d="M33 56h14l-3 24h-8z" fill={look.inner} /> : <path d="M31 55.5q9 9 18 0l-3-2H34z" fill={look.inner} />}
      <rect fill={look.skin} height={12} rx={5} width={12} x={34} y={46} />
      <path d="M34 51q6 5 12 0v3q-6 5-12 0z" fill="#000" opacity={0.12} />
      <circle cx={23.5} cy={35} fill={look.skin} r={3.5} />
      <circle cx={56.5} cy={35} fill={look.skin} r={3.5} />
      <ellipse cx={40} cy={34} fill={look.skin} rx={16.5} ry={17.5} />
      {look.hairStyle === "short" && <path d="M22 33c-2-15 6-22 18-22s20 7 18 22c-2-6-4-9-7-11-7 2-17 2-22 0-3 2-5 5-7 11z" fill={look.hair} />}
      {look.hairStyle === "side" && <path d="M22 34c-3-17 6-24 19-23 12 0 19 8 17 23-2-5-3-8-5-11-9 1-18-1-23-5-1 6-5 9-8 16z" fill={look.hair} />}
      {longHair && <path d="M21 42c-3-20 5-31 19-31s22 11 19 31c-2-7-4-13-8-18-8 1-16 0-21-4-1 8-6 13-9 22z" fill={look.hair} />}
      <ellipse cx={33.5} cy={35.5} fill="#2a1d18" rx={1.9} ry={2.4} />
      <ellipse cx={46.5} cy={35.5} fill="#2a1d18" rx={1.9} ry={2.4} />
      <path d="M36 43q4 3.2 8 0" fill="none" stroke="#c0675b" strokeLinecap="round" strokeWidth={1.6} />
      {look.glasses && (
        <g fill="none" stroke="#2a2a30" strokeWidth={1.6}>
          <circle cx={33.5} cy={35.5} r={4.6} />
          <circle cx={46.5} cy={35.5} r={4.6} />
          <path d="M38.1 35h3.8" />
        </g>
      )}
      {look.hat && (
        <g fill={look.hat}>
          <path d="M21 30c0-13 8-19 19-19s19 6 19 19z" />
          <path d="M40 27h24q-2 5-9 5H40z" />
        </g>
      )}
    </svg>
  );
}
