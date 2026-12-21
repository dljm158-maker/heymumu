import type { DeskId, RestKind } from "@/lib/agents.config";

// 사무실 평면도(단위: m). x는 오른쪽, z는 앞쪽(보는 사람 쪽)이 +다. 방향(heading)은 0이면 앞쪽, Math.PI면 안쪽을 본다.
export const ROOM = { minX: -5, maxX: 5, minZ: -3.4, maxZ: 3.4, wallHeight: 2.6 };

export type Point = { x: number; z: number };

// 2x2로 붙은 책상 묶음
export const DESK_CLUSTER = { x: -1.3, z: 0.35, deskWidth: 1.6, deskDepth: 0.8 };

export type DeskSpot = { deskX: number; deskZ: number; seat: Point; heading: number; stand: Point };

export const DESKS: Record<DeskId, DeskSpot> = {
  "front-left": { deskX: -2.1, deskZ: 0.75, seat: { x: -2.1, z: 1.4 }, heading: Math.PI, stand: { x: -3, z: 1.8 } },
  "front-right": { deskX: -0.5, deskZ: 0.75, seat: { x: -0.5, z: 1.4 }, heading: Math.PI, stand: { x: 0.4, z: 1.8 } },
  "back-left": { deskX: -2.1, deskZ: -0.05, seat: { x: -2.1, z: -0.7 }, heading: 0, stand: { x: -3, z: -1.1 } },
  "back-right": { deskX: -0.5, deskZ: -0.05, seat: { x: -0.5, z: -0.7 }, heading: 0, stand: { x: 0.4, z: -1.1 } },
};

// 쉬는 곳. seat이 있으면 point에 서서 돌아선 뒤 seat으로 물러나 앉는다.
export type RestSpotId = "sofa-left" | "sofa-right" | "coffee" | "bookshelf";
export type RestSpot = { kind: RestKind; label: string; point: Point; heading: number; seat?: Point };

export const REST_SPOTS: Record<RestSpotId, RestSpot> = {
  "sofa-left": { kind: "sofa", label: "소파로 이동 중", point: { x: 1.75, z: -2.15 }, heading: 0, seat: { x: 1.75, z: -2.74 } },
  "sofa-right": { kind: "sofa", label: "소파로 이동 중", point: { x: 2.6, z: -2.15 }, heading: 0, seat: { x: 2.6, z: -2.74 } },
  coffee: { kind: "coffee", label: "커피 마시러 가는 중", point: { x: 4, z: -2.25 }, heading: Math.PI },
  bookshelf: { kind: "bookshelf", label: "책장으로 이동 중", point: { x: -3.75, z: -2.6 }, heading: Math.PI },
};

export const REST_SPOT_IDS: RestSpotId[] = ["sofa-left", "sofa-right", "coffee", "bookshelf"];

// 걸어 다닐 수 있는 지점(Waypoint)과 연결. 책상·벽을 지나는 연결은 만들지 않는다.
export type WaypointId =
  | "aisle-front-left"
  | "aisle-front"
  | "aisle-front-right"
  | "aisle-right"
  | "aisle-back-right"
  | "aisle-back"
  | "aisle-back-left"
  | "aisle-left"
  | "lounge"
  | "lounge-left"
  | "lounge-right"
  | "lounge-coffee"
  | `seat:${DeskId}`
  | `stand:${DeskId}`
  | RestSpotId;

const WAYPOINTS = new Map<WaypointId, Point>([
  ["aisle-front-left", { x: -3.75, z: 2.55 }],
  ["aisle-front", { x: -1.3, z: 2.65 }],
  ["aisle-front-right", { x: 1.15, z: 2.55 }],
  ["aisle-right", { x: 1.15, z: 0.35 }],
  ["aisle-back-right", { x: 1.15, z: -1.9 }],
  ["aisle-back", { x: -1.3, z: -1.95 }],
  ["aisle-back-left", { x: -3.75, z: -1.9 }],
  ["aisle-left", { x: -3.75, z: 0.35 }],
  ["lounge", { x: 2.8, z: -0.2 }],
  ["lounge-left", { x: 1.75, z: -1.5 }],
  ["lounge-right", { x: 2.6, z: -1.5 }],
  ["lounge-coffee", { x: 4, z: -1.5 }],
  ...REST_SPOT_IDS.map((id): [WaypointId, Point] => [id, REST_SPOTS[id].point]),
]);

const LINKS: [WaypointId, WaypointId][] = [
  ["aisle-front-left", "aisle-front"],
  ["aisle-front", "aisle-front-right"],
  ["aisle-front-right", "aisle-right"],
  ["aisle-right", "aisle-back-right"],
  ["aisle-back-right", "aisle-back"],
  ["aisle-back", "aisle-back-left"],
  ["aisle-back-left", "aisle-left"],
  ["aisle-left", "aisle-front-left"],
  ["aisle-right", "lounge"],
  ["aisle-back-right", "lounge-left"],
  ["lounge-left", "lounge-right"],
  ["lounge-right", "lounge-coffee"],
  ["lounge", "lounge-right"],
  ["lounge", "lounge-coffee"],
  ["lounge-left", "sofa-left"],
  ["lounge-right", "sofa-right"],
  ["lounge-coffee", "coffee"],
  ["aisle-back-left", "bookshelf"],
  ["stand:front-left", "aisle-front-left"],
  ["stand:front-left", "aisle-left"],
  ["stand:front-right", "aisle-front-right"],
  ["stand:front-right", "aisle-right"],
  ["stand:back-left", "aisle-back-left"],
  ["stand:back-left", "aisle-left"],
  ["stand:back-right", "aisle-back-right"],
  ["stand:back-right", "aisle-right"],
];

for (const id of ["front-left", "front-right", "back-left", "back-right"] as const) {
  WAYPOINTS.set(`seat:${id}`, DESKS[id].seat);
  WAYPOINTS.set(`stand:${id}`, DESKS[id].stand);
  LINKS.push([`seat:${id}`, `stand:${id}`]);
}

export function waypoint(id: WaypointId): Point {
  const point = WAYPOINTS.get(id);
  if (!point) throw new Error(`Unknown waypoint: ${id}`);
  return point;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// 길의 한 구간. aisle이 false면 책상 옆 좁은 구간이라 한가운데로 걸어야 한다.
export type PathStep = Point & { aisle: boolean };

function isDeskSide(id: WaypointId): boolean {
  return id.startsWith("seat:") || id.startsWith("stand:");
}

// 두 지점 사이의 가장 짧은 길 (다익스트라). 출발 지점은 빼고 도착 지점까지 돌려준다.
export function findPath(from: WaypointId, to: WaypointId): PathStep[] {
  const best = new Map<WaypointId, number>([[from, 0]]);
  const previous = new Map<WaypointId, WaypointId>();
  const open = new Set<WaypointId>([from]);
  while (open.size > 0) {
    const current = [...open].reduce((a, b) => ((best.get(a) ?? Infinity) <= (best.get(b) ?? Infinity) ? a : b));
    open.delete(current);
    if (current === to) break;
    for (const [a, b] of LINKS) {
      const next = a === current ? b : b === current ? a : null;
      if (!next) continue;
      const cost = (best.get(current) ?? Infinity) + distance(waypoint(current), waypoint(next));
      if (cost < (best.get(next) ?? Infinity)) {
        best.set(next, cost);
        previous.set(next, current);
        open.add(next);
      }
    }
  }
  const path: PathStep[] = [];
  let id = to;
  while (id !== from) {
    const before = previous.get(id);
    if (!before) break;
    path.unshift({ ...waypoint(id), aisle: !isDeskSide(id) && !isDeskSide(before) });
    id = before;
  }
  return path;
}
