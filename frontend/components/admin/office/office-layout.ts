import type { AgentId, RestKind } from "@/lib/agents.config";

// 사무실 평면도(단위: m). x는 오른쪽, z는 앞쪽이 +다. 카메라가 (+x, +z) 모서리 위에서 내려다보므로
// 화면에서는 마름모로 보인다: (-7,-7) 위, (7,-7) 오른쪽, (-7,7) 왼쪽, (7,7) 아래.
// 방향(heading)은 바라보는 쪽의 각도다. 0이면 +z, Math.PI / 2면 +x를 본다.
export const ROOM = { min: -7, max: 7, wallHeight: 2.4 };

export type Point = { x: number; z: number };

export function facing(heading: number): Point {
  return { x: Math.sin(heading), z: Math.cos(heading) };
}

// 바닥 구역. 색과 무늬는 office-room.ts가 정한다.
export type ZoneId = "producer" | "cafe" | "gallery" | "gaming" | "reception" | "designer" | "mail" | "trade";
export const ZONES: Record<ZoneId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  producer: { minX: -7, maxX: -3.2, minZ: -7, maxZ: -3.2 },
  cafe: { minX: -7, maxX: -4, minZ: -3.2, maxZ: 0.8 },
  gallery: { minX: -7, maxX: -3, minZ: 2.2, maxZ: 7 },
  gaming: { minX: -3, maxX: 1.4, minZ: 3.6, maxZ: 7 },
  reception: { minX: 1.4, maxX: 7, minZ: 2.2, maxZ: 7 },
  designer: { minX: 3.4, maxX: 7, minZ: -3.4, maxZ: 2.2 },
  mail: { minX: 3.4, maxX: 7, minZ: -7, maxZ: -3.4 },
  trade: { minX: -3.2, maxX: 3.4, minZ: -7, maxZ: -3.4 },
};

// 낮은 칸막이 (시작점 → 끝점). 사이사이 빈 곳이 출입구다.
export const PARTITIONS: [Point, Point][] = [
  [{ x: -3.2, z: -7 }, { x: -3.2, z: -4 }],
  [{ x: -7, z: -3.2 }, { x: -4, z: -3.2 }],
  [{ x: -4, z: -3.2 }, { x: -4, z: -1.8 }],
  [{ x: -4, z: -0.3 }, { x: -4, z: 0.8 }],
  [{ x: -7, z: 2.2 }, { x: -4.6, z: 2.2 }],
  [{ x: -3, z: 3.6 }, { x: -3, z: 7 }],
  [{ x: -3, z: 3.6 }, { x: -1.8, z: 3.6 }],
  [{ x: 0, z: 3.6 }, { x: 1.4, z: 3.6 }],
  [{ x: 1.4, z: 3.6 }, { x: 1.4, z: 7 }],
  [{ x: 3.4, z: 2.2 }, { x: 7, z: 2.2 }],
  [{ x: 3.4, z: 1.2 }, { x: 3.4, z: 2.2 }],
  [{ x: 3.4, z: -2.6 }, { x: 3.4, z: -0.4 }],
  [{ x: 4.3, z: -3.4 }, { x: 7, z: -3.4 }],
  [{ x: 3.4, z: -7 }, { x: 3.4, z: -4.3 }],
  [{ x: -2.6, z: -3.4 }, { x: -0.6, z: -3.4 }],
  [{ x: 1, z: -3.4 }, { x: 2.8, z: -3.4 }],
];

// 바닥에 놓인 가구. 가운데 (x, z), 크기 w(돌리기 전 x 방향) × d(z 방향), turn만큼 돌린다.
// office-room.ts가 이 값으로 가구를 놓고, 걷는 길은 이 영역을 지나지 않게 짰다.
export type Footprint = { x: number; z: number; w: number; d: number; turn: number };

export const FURNITURE = {
  producerDesk: { x: -5, z: -5, w: 1.6, d: 0.8, turn: Math.PI / 4 },
  producerShelfLeft: { x: -6.83, z: -5.8, w: 1.3, d: 0.34, turn: Math.PI / 2 },
  producerShelfBack: { x: -5.8, z: -6.83, w: 1.3, d: 0.34, turn: 0 },
  cafeCounter: { x: -6.6, z: -1.7, w: 0.6, d: 1.6, turn: 0 },
  cafeShelf: { x: -6.83, z: 0, w: 1.3, d: 0.34, turn: Math.PI / 2 },
  whiteboard: { x: -4.45, z: 5, w: 1.2, d: 0.3, turn: 0 },
  gamingDeskLeft: { x: -1.9, z: 5.6, w: 1.6, d: 0.8, turn: Math.PI },
  gamingDeskRight: { x: -0.2, z: 5.6, w: 1.6, d: 0.8, turn: Math.PI },
  meetingTable: { x: 0, z: 0, w: 1.2, d: 1.2, turn: 0 }, // 지름 1.7 원탁 안쪽 사각형,
  receptionDesk: { x: 3.9, z: 3.9, w: 1.6, d: 0.7, turn: Math.PI / 4 },
  sofaRight: { x: 6.58, z: 4.82, w: 1.7, d: 0.84, turn: -Math.PI / 4 },
  sofaLeft: { x: 4.82, z: 6.58, w: 1.7, d: 0.84, turn: (3 * Math.PI) / 4 },
  loungeTable: { x: 5.7, z: 5.7, w: 1, d: 0.5, turn: -Math.PI / 4 },
  easel: { x: 5.45, z: 0.85, w: 0.7, d: 0.5, turn: -Math.PI / 2 }, // 캔버스가 디자이너(-x 쪽)를 본다
  designerDesk: { x: 6.3, z: -1.3, w: 1.4, d: 0.75, turn: -Math.PI / 2 },
  mailDesk: { x: 4.9, z: -4.4, w: 1.6, d: 0.8, turn: Math.PI },
  mailShelfLeft: { x: 4.6, z: -6.78, w: 1.4, d: 0.42, turn: 0 },
  mailShelfRight: { x: 6.2, z: -6.78, w: 1.4, d: 0.42, turn: 0 },
  mailbox: { x: 6.5, z: -5.6, w: 0.5, d: 0.5, turn: 0 },
  tradeBoard: { x: -0.8, z: -6.95, w: 1.6, d: 0.1, turn: 0 },
  copier: { x: 2.4, z: -6.55, w: 0.8, d: 0.7, turn: 0 },
  cabinets: { x: 1.2, z: -6.7, w: 1.2, d: 0.5, turn: 0 },
} satisfies Record<string, Footprint>;

// 화분 자리 (걷는 길과 겹치지 않게 벽·모서리 쪽에 둔다)
export const PLANTS: (Point & { scale: number })[] = [
  { x: -6.6, z: -4.3, scale: 1 },
  { x: -3.7, z: -6.6, scale: 1 },
  { x: -2.7, z: -6.6, scale: 0.9 },
  { x: -6.6, z: -2.8, scale: 0.9 },
  { x: -6.6, z: 2.7, scale: 0.9 },
  { x: -6.6, z: 6.6, scale: 1 },
  { x: -2.6, z: 6.6, scale: 0.9 },
  { x: 1, z: 6.6, scale: 0.9 },
  { x: 2, z: 6.6, scale: 1 },
  { x: 6.6, z: 2.7, scale: 1 },
  { x: 6.6, z: 1.8, scale: 0.9 },
  { x: 6.6, z: -2.9, scale: 0.9 },
  { x: 6.6, z: -4, scale: 0.9 },
  { x: 3.75, z: -5.9, scale: 0.9 },
];

// 회의 원탁 의자. 각도는 원탁 가운데에서 본 방향이다.
export const TABLE_CHAIR_RADIUS = 1.35;
export const TABLE_CHAIR_ANGLES = [-45, 15, 75, 135, 195, 255].map((degree) => (degree * Math.PI) / 180);

function tableSeat(angle: number): Point {
  return { x: TABLE_CHAIR_RADIUS * Math.sin(angle), z: TABLE_CHAIR_RADIUS * Math.cos(angle) };
}

// 원탁에서 일어나면 의자 사이(30도 옆)로 빠져나간다.
function tableStand(angle: number): Point {
  const side = angle + Math.PI / 6;
  return { x: 2 * Math.sin(side), z: 2 * Math.cos(side) };
}

// 에이전트의 일하는 자리. sits가 true면 의자에 앉고, false면 그 자리에 서서 일한다.
// seat에서 일하고, stand에서 일어나 걷기 시작한다. 길은 stand에서 hub로 이어진다.
export type Station = { seat: Point; stand: Point; heading: number; sits: boolean; hub: WaypointId };

const TABLE = TABLE_CHAIR_ANGLES;

export const STATIONS: Record<AgentId, Station> = {
  producer: { seat: { x: -5.46, z: -5.46 }, stand: { x: -6.2, z: -4.72 }, heading: Math.PI / 4, sits: true, hub: "producer-side" },
  barista: { seat: { x: -5.95, z: -1.3 }, stand: { x: -5.3, z: -1.1 }, heading: Math.PI / 2, sits: false, hub: "cafe-in" },
  "hobby-photographer": { seat: { x: -2.9, z: -2 }, stand: { x: -2.5, z: -1.7 }, heading: 0.97, sits: false, hub: "ring-9" },
  docent: { seat: { x: -6.15, z: 4.6 }, stand: { x: -5.4, z: 3.7 }, heading: Math.PI / 2, sits: false, hub: "gallery-in" },
  "info-instructor": { seat: { x: -3.5, z: 5.5 }, stand: { x: -3.5, z: 4.4 }, heading: 0, sits: false, hub: "gallery-in" },
  judge: { seat: tableSeat(TABLE[0]), stand: tableStand(TABLE[0]), heading: TABLE[0] + Math.PI, sits: true, hub: "ring-1" },
  "film-photographer": { seat: tableSeat(TABLE[1]), stand: tableStand(TABLE[1]), heading: TABLE[1] + Math.PI, sits: true, hub: "ring-3" },
  announcer: { seat: tableSeat(TABLE[3]), stand: tableStand(TABLE[3]), heading: TABLE[3] + Math.PI, sits: true, hub: "ring-7" },
  gamer: { seat: { x: -1.9, z: 4.95 }, stand: { x: -2.3, z: 4.3 }, heading: 0, sits: true, hub: "gaming-hub" },
  headhunter: { seat: { x: 3.44, z: 3.44 }, stand: { x: 2.95, z: 2.95 }, heading: Math.PI / 4, sits: false, hub: "reception-hub" },
  "trade-broker": { seat: { x: -0.8, z: -5.9 }, stand: { x: -0.4, z: -4.5 }, heading: 0, sits: false, hub: "trade-hub" },
  "mail-manager": { seat: { x: 4.9, z: -5.05 }, stand: { x: 3.8, z: -5.3 }, heading: 0, sits: true, hub: "mail-in" },
  designer: { seat: { x: 4.75, z: 0.85 }, stand: { x: 4.1, z: 0.5 }, heading: Math.PI / 2, sits: false, hub: "designer-hub" },
};

// 아무도 쓰지 않는 장식용 의자 (원탁의 빈자리, 게임룸 옆자리, 디자이너 책상)
export const SPARE_CHAIRS: { seat: Point; heading: number }[] = [
  ...[TABLE[2], TABLE[4], TABLE[5]].map((angle) => ({ seat: tableSeat(angle), heading: angle + Math.PI })),
  { seat: { x: -0.2, z: 4.95 }, heading: 0 },
  { seat: { x: 5.65, z: -1.3 }, heading: Math.PI / 2 },
];

// 쉬는 곳. seat이 있으면 point에 서서 돌아선 뒤 seat으로 물러나 앉는다.
export type RestSpotId = "sofa-right-a" | "sofa-right-b" | "sofa-left-a" | "sofa-left-b" | "coffee" | "bookshelf";
export type RestSpot = { kind: RestKind; label: string; point: Point; heading: number; seat?: Point };

export const REST_SPOTS: Record<RestSpotId, RestSpot> = {
  "sofa-right-a": { kind: "sofa", label: "소파로 이동 중", point: { x: 5.77, z: 5.03 }, heading: -Math.PI / 4, seat: { x: 6.28, z: 4.52 } },
  "sofa-right-b": { kind: "sofa", label: "소파로 이동 중", point: { x: 6.37, z: 5.63 }, heading: -Math.PI / 4, seat: { x: 6.88, z: 5.12 } },
  "sofa-left-a": { kind: "sofa", label: "소파로 이동 중", point: { x: 5.03, z: 5.77 }, heading: (3 * Math.PI) / 4, seat: { x: 4.52, z: 6.28 } },
  "sofa-left-b": { kind: "sofa", label: "소파로 이동 중", point: { x: 5.63, z: 6.37 }, heading: (3 * Math.PI) / 4, seat: { x: 5.12, z: 6.88 } },
  coffee: { kind: "coffee", label: "커피 마시러 가는 중", point: { x: -5.95, z: -2.25 }, heading: -Math.PI / 2 },
  bookshelf: { kind: "bookshelf", label: "책장으로 이동 중", point: { x: -6.2, z: 0 }, heading: -Math.PI / 2 },
};

export const REST_SPOT_IDS = Object.keys(REST_SPOTS) as RestSpotId[];

// 이름만 붙는 물건 (에이전트가 아니다)
export type LandmarkId = "trade-board" | "mailbox";
export const LANDMARKS: Record<LandmarkId, { label: string; x: number; y: number; z: number }> = {
  "trade-board": { label: "중고거래 게시판", x: -0.8, y: 2.25, z: -6.9 },
  mailbox: { label: "우체통", x: 6.5, y: 1.25, z: -5.6 },
};

// 걸어 다닐 수 있는 지점(Waypoint)과 연결. 가구·칸막이를 지나는 연결은 만들지 않는다.
// 가운데 원탁을 도는 고리(ring-0 ~ ring-11)에 구역 입구(hub)가 이어진다.
const RING_RADIUS = 2.5;
const RING_IDS = Array.from({ length: 12 }, (_, index) => `ring-${index}` as const);
type RingId = (typeof RING_IDS)[number];

export type WaypointId =
  | RingId
  | "producer-hub"
  | "producer-in"
  | "producer-side"
  | "cafe-hub"
  | "cafe-in"
  | "gallery-hub"
  | "gallery-in"
  | "gaming-hub"
  | "reception-hub"
  | "reception-right"
  | "reception-left"
  | "lounge-right"
  | "lounge-left"
  | "designer-hub"
  | "mail-hub"
  | "mail-in"
  | "trade-hub"
  | `seat:${AgentId}`
  | `stand:${AgentId}`
  | RestSpotId;

// ring-k는 원탁 가운데에서 (-45 + 30k)도 방향에 있다.
// ring-0 왼쪽(갤러리), ring-3 아래(안내데스크), ring-6 오른쪽(우편실), ring-9 위(프로듀서실)
function ringPoint(index: number): Point {
  const angle = ((-45 + 30 * index) * Math.PI) / 180;
  return { x: RING_RADIUS * Math.sin(angle), z: RING_RADIUS * Math.cos(angle) };
}

const WAYPOINTS = new Map<WaypointId, Point>([
  ...RING_IDS.map((id, index): [WaypointId, Point] => [id, ringPoint(index)]),
  ["producer-hub", { x: -2.9, z: -2.9 }],
  ["producer-in", { x: -3.8, z: -3.8 }],
  ["producer-side", { x: -5.9, z: -3.7 }],
  ["cafe-hub", { x: -3.5, z: -1.05 }],
  ["cafe-in", { x: -4.6, z: -1.05 }],
  ["gallery-hub", { x: -2.7, z: 2.7 }],
  ["gallery-in", { x: -3.8, z: 3 }],
  ["gaming-hub", { x: -0.9, z: 3.2 }],
  ["reception-hub", { x: 2.4, z: 2.4 }],
  ["reception-right", { x: 5.2, z: 2.75 }],
  ["lounge-right", { x: 5.1, z: 4.3 }],
  ["reception-left", { x: 2.75, z: 5.2 }],
  ["lounge-left", { x: 4.3, z: 5.1 }],
  ["designer-hub", { x: 2.9, z: 0.5 }],
  ["mail-hub", { x: 3, z: -3 }],
  ["mail-in", { x: 3.85, z: -3.85 }],
  ["trade-hub", { x: 0.2, z: -3 }],
  ...REST_SPOT_IDS.map((id): [WaypointId, Point] => [id, REST_SPOTS[id].point]),
]);

const LINKS: [WaypointId, WaypointId][] = [
  ...RING_IDS.map((id, index): [WaypointId, WaypointId] => [id, RING_IDS[(index + 1) % RING_IDS.length]]),
  ["ring-9", "producer-hub"],
  ["producer-hub", "producer-in"],
  ["producer-in", "producer-side"],
  ["ring-10", "cafe-hub"],
  ["cafe-hub", "cafe-in"],
  ["cafe-in", "coffee"],
  ["cafe-in", "bookshelf"],
  ["ring-0", "gallery-hub"],
  ["gallery-hub", "gallery-in"],
  ["ring-1", "gaming-hub"],
  ["ring-3", "reception-hub"],
  ["reception-hub", "reception-right"],
  ["reception-hub", "reception-left"],
  ["reception-right", "lounge-right"],
  ["lounge-right", "sofa-right-a"],
  ["sofa-right-a", "sofa-right-b"],
  ["reception-left", "lounge-left"],
  ["lounge-left", "sofa-left-a"],
  ["sofa-left-a", "sofa-left-b"],
  ["ring-4", "designer-hub"],
  ["ring-6", "mail-hub"],
  ["mail-hub", "mail-in"],
  ["ring-7", "trade-hub"],
];

for (const [id, station] of Object.entries(STATIONS) as [AgentId, Station][]) {
  WAYPOINTS.set(`seat:${id}`, station.seat);
  WAYPOINTS.set(`stand:${id}`, station.stand);
  LINKS.push([`seat:${id}`, `stand:${id}`], [`stand:${id}`, station.hub]);
}

export function waypoint(id: WaypointId): Point {
  const point = WAYPOINTS.get(id);
  if (!point) throw new Error(`Unknown waypoint: ${id}`);
  return point;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// 길의 한 구간. aisle이 false면 자리 옆 좁은 구간이라 한가운데로 걸어야 한다.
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

// 개발용 점검: 모든 연결 구간 (office-layout 점검 스크립트가 쓴다)
export function allLinks(): [WaypointId, Point, WaypointId, Point][] {
  return LINKS.map(([a, b]) => [a, waypoint(a), b, waypoint(b)]);
}
