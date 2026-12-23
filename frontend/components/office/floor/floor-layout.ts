import type { OfficeRoleId } from "@/lib/office-roles";
import type { Point } from "@/components/admin/office/office-layout";

// 사무실 평면(단위: m). x는 오른쪽, z는 앞쪽(보는 사람 쪽)이 +다.
// 위쪽 룸 3개는 복도보다 조금 높고, 아래쪽 룸 2개는 한 층 낮다. 그래서 아래쪽 룸의 벽이 복도를 가리지 않는다.
export const UPPER = { floor: 0.45, back: -6.6, front: -2.4, left: -9, right: 9, wall: 2.9 };
export const CORRIDOR = { back: UPPER.front, front: -0.9 };
export const LOWER = { floor: -2.3, back: CORRIDOR.front, front: 3.9, left: -9.3, right: 9.3, wall: 2.3 };
// 룸2 뒷벽은 가운데가 뒤로 꺾여 있다.
export const BAY = { x: 2.3, z: -7.9 };

export type FloorRoom = {
  minX: number;
  maxX: number;
  level: typeof UPPER | typeof LOWER;
  seat: Point; // 책상 의자. 화면(-z)을 보고 앉는다.
  seatHeading: number;
  stand: Point; // 일어나서 스트레칭하는 자리
  seatedStretch: boolean; // true면 일어나지 않고 의자에 기대 기지개를 켠다
};

export const FLOOR_ROOMS: Record<OfficeRoleId, FloorRoom> = {
  architect: { minX: -9, maxX: -3.1, level: UPPER, seat: { x: -6.7, z: -4.95 }, seatHeading: Math.PI, stand: { x: -5.75, z: -3.75 }, seatedStretch: false },
  "developer-1": { minX: -3.1, maxX: 3.1, level: UPPER, seat: { x: -0.35, z: -4.55 }, seatHeading: Math.PI + 0.25, stand: { x: 0.6, z: -3.6 }, seatedStretch: true },
  "developer-2": { minX: 3.1, maxX: 9, level: UPPER, seat: { x: 4.95, z: -4.95 }, seatHeading: Math.PI, stand: { x: 6, z: -3.9 }, seatedStretch: false },
  publisher: { minX: -9.3, maxX: 0, level: LOWER, seat: { x: -3.2, z: 2.35 }, seatHeading: Math.PI, stand: { x: -5.35, z: 2.1 }, seatedStretch: false },
  dba: { minX: 0, maxX: 9.3, level: LOWER, seat: { x: 5.4, z: 2.55 }, seatHeading: Math.PI, stand: { x: 3.1, z: 2.15 }, seatedStretch: false },
};

export const FLOOR_ROOM_IDS = Object.keys(FLOOR_ROOMS) as OfficeRoleId[];
