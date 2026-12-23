import type { OfficeRoleId } from "@/lib/office-roles";

// 라운지에 나오는 사람: 사무실로 갈 수 있는 역할 5명과 라운지에만 있는 관리자 전용 에이전트 2명
export type AdminActorId = "mail-manager" | "gamer";
export type OfficeActorId = OfficeRoleId | AdminActorId;

export type Point = { x: number; z: number };
export type Area = { minX: number; maxX: number; minZ: number; maxZ: number };

// 라운지 평면도(단위: m). 카메라가 (+x, +z) 모서리 위에서 내려다보므로 화면에서는 마름모로 보인다.
// (-x, -z)가 화면 위, (+x, -z)가 오른쪽, (-x, +z)가 왼쪽, (+x, +z)가 아래다.
// 방향(heading)은 바라보는 쪽의 각도다. 0이면 +z, Math.PI / 2면 +x를 본다.
export const HALL: Area = { minX: -6.5, maxX: 6.5, minZ: -6.5, maxZ: 6.5 };
export const GAME_ZONE: Area = { minX: -4, maxX: 1, minZ: 4.8, maxZ: 9 }; // 왼쪽 아래로 튀어나온 방
export const MAIL_ZONE: Area = { minX: 4.8, maxX: 9, minZ: -4, maxZ: 1 }; // 오른쪽 아래로 튀어나온 방
export const WALL_HEIGHT = 2.8;
export const LOW_WALL_HEIGHT = 1.6; // 앞쪽 방의 벽. 뒤에 있는 사람을 가리지 않게 낮다.

// 쉬는 동작. 자세는 office-character.ts가 정한다.
export type Leisure = "chat" | "sip" | "lounge" | "vend" | "brew" | "game" | "sort";

// 한 사람이 머무는 자리. 자리가 여럿이면 차례로 옮겨 다닌다.
export type LoungeStop = {
  spot: Point;
  heading: number;
  hip: number | null; // 앉았을 때 엉덩이 높이. null이면 서 있는다.
  leisure: Leisure;
  activities: string[]; // 말풍선
  path: Point[]; // 다음 자리로 걸어갈 때 지나는 곳
};

const BAR_PATH: Point[] = [{ x: -2.65, z: 0.6 }, { x: -2.65, z: -3.1 }, { x: -4.9, z: -3.1 }];

export const LOUNGE_STOPS: Record<OfficeActorId, LoungeStop[]> = {
  architect: [
    { spot: { x: 2.72, z: 3.75 }, heading: 1.25, hip: 0.52, leisure: "chat", activities: ["퍼블리셔와 이야기하는 중", "커피 마시는 중", "주말 계획 듣는 중"], path: [] },
  ],
  publisher: [
    { spot: { x: 3.65, z: 2.82 }, heading: 0.15, hip: 0.52, leisure: "chat", activities: ["아키텍트와 이야기하는 중", "새 카페 이야기하는 중", "커피 식히는 중"], path: [] },
  ],
  "developer-1": [
    { spot: { x: -3.1, z: 0.6 }, heading: -0.75, hip: 0.83, leisure: "sip", activities: ["바에서 커피 마시는 중", "원두 향 맡는 중"], path: BAR_PATH },
    { spot: { x: -5.2, z: -0.6 }, heading: -Math.PI / 2, hip: null, leisure: "brew", activities: ["커피 내리는 중"], path: [...BAR_PATH].reverse() },
  ],
  "developer-2": [
    { spot: { x: 2.45, z: -2.8 }, heading: 0.35, hip: 0.56, leisure: "lounge", activities: ["소파에서 쉬는 중", "음악 듣는 중", "커피 마시는 중"], path: [] },
  ],
  dba: [
    { spot: { x: -2.75, z: -5.15 }, heading: Math.PI + 0.25, hip: null, leisure: "vend", activities: ["간식 고르는 중", "자판기에서 음료 뽑는 중"], path: [{ x: -2, z: -4.2 }] },
    { spot: { x: -0.9, z: -4.4 }, heading: 0.6, hip: null, leisure: "sip", activities: ["음료 마시는 중", "잠시 쉬는 중"], path: [{ x: -2, z: -4.2 }] },
  ],
  "mail-manager": [
    { spot: { x: 7, z: -2.25 }, heading: 0.35, hip: null, leisure: "sort", activities: ["우편물 분류하는 중", "편지 확인하는 중"], path: [] },
  ],
  gamer: [
    { spot: { x: -1.45, z: 7.35 }, heading: Math.PI - 0.55, hip: 0.42, leisure: "game", activities: ["게임하는 중", "보스와 싸우는 중", "신기록 도전하는 중"], path: [] },
  ],
};

// 이름표가 붙는 물건 (사람이 아니다)
export type LandmarkId = "mailbox";
export const LANDMARKS: Record<LandmarkId, { label: string; x: number; y: number; z: number }> = {
  mailbox: { label: "우체통", x: 5.35, y: 1.5, z: -0.7 },
};

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
