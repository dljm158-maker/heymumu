import type { ReactNode } from "react";
import Link from "next/link";
import type { OfficeRoom } from "@/lib/office-room-api";
import { OFFICE_ROLES } from "@/lib/office-roles";
import type { OfficeRole, OfficeRoleId } from "@/lib/office-roles";
import { AgentAvatar } from "@/components/admin/agent-avatar";
import { cn } from "@/lib/utils";

const WOOD = "#c99a63";
const DARK_WOOD = "#8a5a3a";

// --- 위에서 내려다본 소품 ---

function Desk({ x, y, w, h = 44 }: { x: number; y: number; w: number; h?: number }) {
  return (
    <>
      <rect fill="#000" height={h} opacity={0.12} rx={5} width={w} x={x + 3} y={y + 4} />
      <rect fill={WOOD} height={h} rx={5} stroke={DARK_WOOD} strokeWidth={2} width={w} x={x} y={y} />
    </>
  );
}

function Chair({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} fill="#3b4256" r={13} />
      <path d={`M${x - 13} ${y + 4}a13 13 0 0 0 26 0`} fill="none" stroke="#22283a" strokeLinecap="round" strokeWidth={5} />
    </>
  );
}

function Monitor({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <>
      <rect fill="#22242a" height={24} rx={3} width={42} x={x} y={y} />
      <rect fill={color} height={18} rx={1.5} width={36} x={x + 3} y={y + 3} />
      <path d={`M${x + 8} ${y + 9}h16M${x + 8} ${y + 14}h24`} stroke="#fff" strokeLinecap="round" strokeWidth={2} />
    </>
  );
}

function Plant({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} fill="#e8d3b4" r={12} />
      {[0, 60, 120].map((turn) => (
        <ellipse cx={x} cy={y} fill="#4b9a58" key={turn} rx={16} ry={5} transform={`rotate(${turn} ${x} ${y})`} />
      ))}
    </>
  );
}

// 룸마다 다른 소품. 캐릭터가 서는 왼쪽 아래(0~110, 90~210)는 비워 둔다.
const ROOM_PROPS: Record<OfficeRoleId, ReactNode> = {
  architect: (
    <>
      {["#b4473d", "#35588f", "#d9a441", "#3f7d67", "#6b4a8a", "#35588f", "#b4473d", "#d9a441"].map((color, index) => (
        <rect fill={color} height={18} key={index} width={11} x={20 + index * 13} y={12} />
      ))}
      <path d="M16 32h112" stroke={DARK_WOOD} strokeWidth={5} />
      <Desk h={74} w={156} x={140} y={62} />
      <rect fill="#2f6fb5" height={52} rx={2} width={96} x={152} y={72} />
      <path d="M160 82h38v30h-38zM198 92h40v20h-40M174 82v30M218 92v20" fill="none" stroke="#dcecff" strokeWidth={2} />
      <path d="M262 74l22 40" stroke="#f2c14e" strokeLinecap="round" strokeWidth={5} />
      <Chair x={218} y={160} />
      <Plant x={292} y={28} />
    </>
  ),
  "developer-1": (
    <>
      <Desk w={150} x={24} y={20} />
      <Monitor color="#2b6a8f" x={42} y={26} />
      <Monitor color="#2f7d5b" x={92} y={26} />
      <Chair x={116} y={86} />
      {[0, 1].map((index) => (
        <g key={index}>
          <rect fill="#2b2f3a" height={96} rx={4} width={46} x={208 + index * 54} y={24} />
          {[0, 1, 2, 3, 4].map((row) => (
            <g key={row}>
              <rect fill="#454b5c" height={11} rx={2} width={36} x={213 + index * 54} y={32 + row * 17} />
              <circle cx={243 + index * 54} cy={37.5 + row * 17} fill={(row + index) % 3 === 0 ? "#ffd166" : "#4fd08a"} r={2.6} />
            </g>
          ))}
        </g>
      ))}
      <path d="M231 120v24h-90v-20" fill="none" stroke="#5c6b7a" strokeDasharray="5 4" strokeWidth={2.5} />
      <Plant x={288} y={176} />
    </>
  ),
  "developer-2": (
    <>
      <rect fill="#fbfbf8" height={66} rx={3} stroke="#9aa3b2" strokeWidth={3} width={128} x={20} y={12} />
      {[22, 36, 28, 46, 40].map((height, index) => (
        <rect fill={["#7fa8f0", "#5ec9a4", "#ffd166", "#ee7f78", "#8f7be0"][index]} height={height} key={index} width={14} x={34 + index * 21} y={70 - height} />
      ))}
      <Desk w={138} x={166} y={70} />
      <Monitor color="#5b3a9a" x={182} y={76} />
      <rect fill="#c3c7cd" height={24} rx={3} width={36} x={248} y={82} />
      <rect fill="#4a5162" height={11} rx={1.5} width={28} x={252} y={86} />
      <Chair x={226} y={138} />
      <Plant x={290} y={28} />
    </>
  ),
  publisher: (
    <>
      <path d="M44 82L66 12M108 82L86 12M76 12v76" stroke={DARK_WOOD} strokeLinecap="round" strokeWidth={5} />
      <rect fill="#fffdf6" height={48} rx={2} stroke="#d8c8a8" strokeWidth={2} width={76} x={38} y={20} />
      <circle cx={60} cy={44} fill="#ee7f78" r={13} />
      <rect fill="#7fa8f0" height={20} width={24} x={80} y={36} />
      <Desk h={54} w={176} x={190} y={62} />
      <Monitor color="#e08a3c" x={208} y={74} />
      <rect fill="#fff" height={34} rx={3} stroke="#9aa3b2" strokeWidth={2} width={76} x={272} y={72} />
      <path d="M282 82h30M282 90h50M282 98h20" stroke="#8b97ab" strokeWidth={3} />
      <Chair x={278} y={146} />
      {["#ee7f78", "#f2a65a", "#ffd166", "#5ec9a4", "#7fa8f0", "#8f7be0"].map((color, index) => (
        <rect fill={color} height={26} key={color} rx={3} width={26} x={392 + (index % 2) * 32} y={18 + Math.floor(index / 2) * 32} />
      ))}
      <Plant x={440} y={172} />
    </>
  ),
  dba: (
    <>
      {["#4a7fc1", "#3f9a80", "#8f7be0"].map((color, index) => (
        <g key={color} transform={`translate(${30 + index * 66} 14)`}>
          <path d="M0 10v50c0 14 50 14 50 0V10z" fill={color} />
          <path d="M0 27c0 13 50 13 50 0M0 44c0 13 50 13 50 0" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2.5} />
          <ellipse cx={25} cy={10} fill={color} rx={25} ry={9} stroke="#fff" strokeOpacity={0.85} strokeWidth={2.5} />
        </g>
      ))}
      <Desk w={132} x={250} y={74} />
      <Monitor color="#a8433a" x={266} y={82} />
      <rect fill="#fbfbf8" height={28} rx={2} width={48} x={320} y={82} />
      <path d="M320 91h48M336 82v28M352 82v28M320 100h48" stroke="#9aa3b2" strokeWidth={1.5} />
      <Chair x={312} y={142} />
      {[0, 1, 2].map((index) => (
        <g key={index}>
          <rect fill="#c3c9d2" height={50} rx={3} stroke="#8b93a1" strokeWidth={2} width={44} x={418} y={16 + index * 56} />
          <path d={`M431 ${41 + index * 56}h18`} stroke="#5c6b7a" strokeLinecap="round" strokeWidth={4} />
        </g>
      ))}
    </>
  ),
};

// --- 룸과 평면도 ---

const FLOOR_CLASS: Record<OfficeRoleId, string> = {
  architect: "bg-[#dfe8dc] dark:bg-[#28352c]",
  "developer-1": "bg-[#dfe5f2] dark:bg-[#262d40]",
  "developer-2": "bg-[#e6e0f0] dark:bg-[#302a40]",
  publisher: "bg-[#f3e6d5] dark:bg-[#3a3026]",
  dba: "bg-[#efdfdc] dark:bg-[#3a2928]",
};

function Room({ role, occupant }: { role: OfficeRole; occupant: OfficeRoom | undefined }) {
  const mine = occupant?.is_mine === true;
  const upper = role.room <= 3; // 1~3번은 복도 위, 4~5번은 복도 아래
  const width = upper ? 320 : 480;
  return (
    <li className={cn("relative", upper ? "min-[901px]:col-span-2" : "min-[901px]:col-span-3")}>
      <Link
        aria-label={`룸 ${role.room} ${role.name}: ${role.work}${occupant ? `. ${occupant.name}` : ""}${mine ? " (내 룸)" : ""}`}
        className={cn(
          "flex h-full flex-col transition-[filter] hover:brightness-95 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#0b5cab] dark:hover:brightness-110",
          mine ? "bg-[#fff3c4] shadow-[inset_0_0_0_5px_#e0a100] dark:bg-[#4a4020] dark:shadow-[inset_0_0_0_5px_#ffd166]" : FLOOR_CLASS[role.id],
        )}
        data-room={role.id}
        href={`/office/rooms/${role.id}`}
      >
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-5 pt-4">
          <span className="rounded bg-[#3b3f4e] px-2 py-1 text-[13px] leading-none font-bold text-white">룸 {role.room}</span>
          <span className="text-[19px] leading-tight font-bold">{role.name}</span>
          {mine && <span className="rounded bg-[#8a5a00] px-2 py-1 text-[13px] leading-none font-bold text-white">★ 내 룸</span>}
          <span className="w-full text-[14px] text-[#4d5564] dark:text-[#c3c7d6]">{role.work}</span>
        </span>
        <span className="relative mt-auto block">
          <svg aria-hidden="true" className="block h-auto w-full" viewBox={`0 0 ${width} 210`}>
            {ROOM_PROPS[role.id]}
          </svg>
          {/* 내 캐릭터만 강조한다. 다른 사람은 이름표와 캐릭터만 보인다. */}
          {occupant && (
            <span className="absolute bottom-[7%] left-[4%] flex flex-col items-center" data-occupant={mine ? "me" : "other"}>
              <span className="mb-1 rounded-md bg-[#1b1d27] px-2.5 py-1.5 text-[14px] leading-none font-bold whitespace-nowrap text-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] max-[480px]:px-2 max-[480px]:text-[12px]">
                {role.name}-{occupant.name}
              </span>
              <span
                className={cn(
                  "size-[72px] overflow-hidden rounded-full border-[3px] bg-white shadow-[0_3px_8px_rgba(0,0,0,0.3)] max-[480px]:size-14",
                  mine ? "border-[#e0a100]" : "border-white",
                )}
              >
                <AgentAvatar className="size-full" look={role.look} />
              </span>
            </span>
          )}
        </span>
      </Link>
      {/* 복도로 난 문 */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-1/2 hidden h-2 w-20 -translate-x-1/2 bg-[#e9e2d6] min-[901px]:block dark:bg-[#23252f]",
          upper ? "-bottom-2" : "-top-2",
        )}
      />
    </li>
  );
}

// 위에서 내려다본 2D 사무실 평면도. 룸을 누르면 그 룸의 페이지로 간다. 좁은 화면에서는 룸이 세로로 놓인다.
export function OfficeFloor({ occupants }: { occupants: OfficeRoom[] }) {
  const rooms = OFFICE_ROLES.map((role) => (
    <Room key={role.id} occupant={occupants.find((room) => room.role_id === role.id)} role={role} />
  ));
  return (
    <ul
      aria-label="사무실 평면도"
      className="grid grid-cols-1 gap-2 rounded-lg bg-[#5a5f70] p-2 min-[901px]:grid-cols-6 dark:bg-[#7a7f93]"
    >
      {rooms.slice(0, 3)}
      <li
        aria-hidden="true"
        className="col-span-6 hidden h-14 place-items-center bg-[#e9e2d6] text-[14px] tracking-[0.5em] text-[#7d7466] min-[901px]:grid dark:bg-[#23252f] dark:text-[#9a9eb0]"
      >
        복도
      </li>
      {rooms.slice(3)}
    </ul>
  );
}
