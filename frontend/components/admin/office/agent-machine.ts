import type { AgentLook, RestKind } from "@/lib/agents.config";
import { distance, findPath, REST_SPOT_IDS, REST_SPOTS, STATIONS, waypoint } from "@/components/admin/office/office-layout";
import type { OfficeActorId, PathStep, Point, RestSpotId, Station, WaypointId } from "@/components/admin/office/office-layout";

export type AgentState = "SITTING_WORKING" | "STANDING_IDLE" | "WALKING" | "RESTING";
export type AgentStatus = { state: AgentState; activity: string };
// 오피스에 세울 사람 한 명의 정보
export type OfficeActor = {
  id: OfficeActorId;
  name: string;
  look: AgentLook;
  workLines: string[];
  restLines: Record<RestKind, string>;
};

const STATE_MIN_SECONDS = 6;
const STATE_MAX_SECONDS = 15;
const WALK_SPEED = 1.05; // m/s
const SIT_SECONDS = 0.8;
const LANE_OFFSET = 0.19; // 마주 오는 사람과 겹치지 않게 진행 방향의 오른쪽으로 걷는다
const PERSONAL_SPACE = 0.62;
const MAX_WAIT_SECONDS = 2;
const KEEP_APART = 0.5; // 이보다 가까워지면 서로 옆으로 비켜 선다

type Target = { state: Exclude<AgentState, "WALKING">; waypoint: WaypointId; restSpot: RestSpotId | null };

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function stateSeconds(): number {
  return STATE_MIN_SECONDS + Math.random() * (STATE_MAX_SECONDS - STATE_MIN_SECONDS);
}

function damp(current: number, target: number, rate: number, delta: number): number {
  return target + (current - target) * Math.exp(-rate * delta);
}

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// 에이전트 한 명의 상태 머신. 화면과 상관없이 위치·방향·상태만 계산한다.
//   SITTING_WORKING ↔ STANDING_IDLE ↔ WALKING ↔ RESTING
export class AgentMachine {
  readonly agent: OfficeActor;
  held = false; // true면 그 자리에 멈춰 있는다 (머리 위에 버튼이 떠 있는 동안)
  state: AgentState = "SITTING_WORKING";
  activity: string;
  position: Point;
  heading: number;
  sitting = 1; // 0: 서 있음, 1: 앉아 있음
  walkSpeed = 0; // 지금 실제로 걷는 속도 (팔다리 움직임에 쓴다)
  stateTime = 0; // 이 상태가 된 뒤 지난 시간(초)
  target: Target;

  private readonly priority: number;
  private readonly station: Station;
  private base: Point; // 길 위의 위치. 실제 위치(position)는 여기에 차선 간격을 더한 값이다.
  private lane: Point = { x: 0, z: 0 };
  private path: PathStep[] = [];
  private leaving: RestSpotId | null = null; // 떠나는 중이라 아직 완전히 비지 않은 자리
  private secondsLeft: number;
  private waited = 0;

  constructor(agent: OfficeActor, priority: number) {
    this.agent = agent;
    this.priority = priority;
    this.station = STATIONS[agent.id];
    this.target = { state: "SITTING_WORKING", waypoint: `seat:${agent.id}`, restSpot: null };
    this.base = { ...this.station.seat };
    this.position = { ...this.station.seat };
    this.heading = this.station.heading;
    // 서서 일하는 사람은 처음부터 서 있다.
    this.sitting = this.station.sits ? 1 : 0;
    this.activity = agent.workLines[0];
    this.secondsLeft = stateSeconds();
  }

  get id(): OfficeActorId {
    return this.agent.id;
  }

  get restSpot(): RestSpotId | null {
    return this.state === "RESTING" ? this.target.restSpot : null;
  }

  update(delta: number, others: AgentMachine[]): void {
    if (this.held) {
      this.walkSpeed = 0;
      return;
    }
    this.stateTime += delta;
    if (this.state === "WALKING") {
      this.walk(delta, others);
    } else {
      this.stay(delta);
      this.secondsLeft -= delta;
      if (this.secondsLeft <= 0) this.chooseNext(others);
    }
    this.updatePosition();
  }

  private chooseNext(others: AgentMachine[]): void {
    const chance = Math.random();
    if (this.state === "SITTING_WORKING") {
      if (chance < 0.45) this.goStand();
      else this.goRest(others);
    } else if (this.state === "STANDING_IDLE") {
      if (chance < 0.55) this.goWork();
      else this.goRest(others);
    } else if (chance < 0.75) {
      this.goWork();
    } else {
      this.goRest(others);
    }
  }

  private goWork(): void {
    this.go({ state: "SITTING_WORKING", waypoint: `seat:${this.agent.id}`, restSpot: null }, "자리로 돌아가는 중");
  }

  private goStand(): void {
    this.go({ state: "STANDING_IDLE", waypoint: `stand:${this.agent.id}`, restSpot: null }, "자리에서 일어나는 중");
  }

  private goRest(others: AgentMachine[]): void {
    const taken = new Set([this, ...others].flatMap((machine) => [machine.target.restSpot, machine.leaving]));
    const free = REST_SPOT_IDS.filter((id) => !taken.has(id));
    if (free.length === 0) {
      this.goWork();
      return;
    }
    const restSpot = pick(free);
    this.go({ state: "RESTING", waypoint: restSpot, restSpot }, REST_SPOTS[restSpot].label);
  }

  private go(target: Target, activity: string): void {
    this.path = findPath(this.target.waypoint, target.waypoint);
    this.leaving = this.target.restSpot;
    this.target = target;
    this.waited = 0;
    this.enter("WALKING", activity);
  }

  private enter(state: AgentState, activity: string): void {
    this.state = state;
    this.activity = activity;
    this.stateTime = 0;
  }

  private arrive(): void {
    this.base = { ...waypoint(this.target.waypoint) };
    this.walkSpeed = 0;
    this.secondsLeft = stateSeconds();
    const { state, restSpot } = this.target;
    if (state === "SITTING_WORKING") this.enter(state, pick(this.agent.workLines));
    else if (state === "STANDING_IDLE" || !restSpot) this.enter("STANDING_IDLE", "잠시 기지개 켜는 중");
    else this.enter("RESTING", this.agent.restLines[REST_SPOTS[restSpot].kind]);
  }

  private stay(delta: number): void {
    const spot = this.target.restSpot ? REST_SPOTS[this.target.restSpot] : null;
    const facing = spot?.heading ?? this.station.heading;
    this.turn(facing, delta);
    this.moveLane(0, 0, delta);
    const sits = (this.state === "SITTING_WORKING" && this.station.sits) || spot?.seat !== undefined;
    // 돌아선 다음에 앉는다.
    if (sits && Math.abs(angleBetween(this.heading, facing)) < 0.3) {
      this.sitting = Math.min(1, this.sitting + delta / SIT_SECONDS);
    }
  }

  private walk(delta: number, others: AgentMachine[]): void {
    // 앉아 있었다면 먼저 일어난다.
    if (this.sitting > 0) {
      this.sitting = Math.max(0, this.sitting - delta / SIT_SECONDS);
      return;
    }
    const next = this.path[0];
    if (!next) {
      this.arrive();
      return;
    }
    const gap = distance(this.base, next);
    if (gap < 0.001) {
      this.path.shift();
      return;
    }
    const direction = { x: (next.x - this.base.x) / gap, z: (next.z - this.base.z) / gap };
    this.turn(Math.atan2(direction.x, direction.z), delta);

    const blocked = this.isBlocked(direction, others);
    this.waited = blocked ? this.waited + delta : 0;
    // 크게 돌아야 할 때는 천천히 걷는다.
    const turning = Math.max(0.15, Math.cos(angleBetween(this.heading, Math.atan2(direction.x, direction.z))));
    const wanted = blocked && this.waited < MAX_WAIT_SECONDS ? 0 : WALK_SPEED * turning;
    this.walkSpeed = damp(this.walkSpeed, wanted, 10, delta);

    const step = Math.min(gap, this.walkSpeed * delta);
    this.base = { x: this.base.x + direction.x * step, z: this.base.z + direction.z * step };
    // 책상 옆 좁은 구간과 목적지 바로 앞에서는 길 한가운데로 걷는다.
    const offset = next.aisle && (this.path.length > 1 || gap > 0.5) ? LANE_OFFSET : 0;
    const push = this.pushAway(others);
    this.moveLane(-direction.z * offset + push.x, direction.x * offset + push.z, delta);
    if (step >= gap) this.path.shift();
    if (this.leaving && distance(this.position, REST_SPOTS[this.leaving].point) > 1.3) this.leaving = null;
  }

  private isBlocked(direction: Point, others: AgentMachine[]): boolean {
    return others.some((other) => {
      if (other.state !== "WALKING" || other.sitting > 0) return false;
      const gap = distance(this.position, other.position);
      if (gap > PERSONAL_SPACE || gap < 0.001) return false;
      const ahead = ((other.position.x - this.position.x) * direction.x + (other.position.z - this.position.z) * direction.z) / gap;
      if (ahead < 0.5) return false;
      const sameWay = Math.cos(angleBetween(this.heading, other.heading));
      if (sameWay < -0.6) return false; // 마주 오는 사람은 서로 오른쪽으로 비켜 지나간다
      return sameWay > 0.6 || other.priority < this.priority;
    });
  }

  private pushAway(others: AgentMachine[]): Point {
    const push = { x: 0, z: 0 };
    for (const other of others) {
      const gap = distance(this.position, other.position);
      if (gap >= KEEP_APART || gap < 0.001) continue;
      const strength = ((KEEP_APART - gap) / gap) * 1.2;
      push.x += (this.position.x - other.position.x) * strength;
      push.z += (this.position.z - other.position.z) * strength;
    }
    return push;
  }

  private turn(target: number, delta: number): void {
    this.heading += angleBetween(this.heading, target) * (1 - Math.exp(-7 * delta));
  }

  private moveLane(x: number, z: number, delta: number): void {
    this.lane = { x: damp(this.lane.x, x, 7, delta), z: damp(this.lane.z, z, 7, delta) };
  }

  private updatePosition(): void {
    const spot = this.target.restSpot && this.state !== "WALKING" ? REST_SPOTS[this.target.restSpot] : this.leavingSpot();
    const seat = spot?.seat;
    const slide = seat ? this.sitting * this.sitting * (3 - 2 * this.sitting) : 0;
    this.position = {
      x: this.base.x + this.lane.x + (seat ? (seat.x - this.base.x) * slide : 0),
      z: this.base.z + this.lane.z + (seat ? (seat.z - this.base.z) * slide : 0),
    };
  }

  // 소파에서 일어나는 동안에는 방금까지 앉아 있던 자리를 기준으로 움직인다.
  private leavingSpot() {
    if (this.sitting <= 0) return null;
    return REST_SPOT_IDS.map((id) => REST_SPOTS[id]).find((spot) => spot.seat && distance(spot.point, this.base) < 0.01) ?? null;
  }
}

// 소파에 두 명이 함께 앉아 있는 동안에는 대화하는 말풍선으로 바꾼다.
export function updateConversations(machines: AgentMachine[]): void {
  const onSofa = machines.filter((machine) => machine.restSpot && REST_SPOTS[machine.restSpot].kind === "sofa");
  onSofa.forEach((machine) => {
    machine.activity = onSofa.length > 1 ? "동료와 대화 중" : machine.agent.restLines.sofa;
  });
}
