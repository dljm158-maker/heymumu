import type { AgentLook } from "@/lib/agents.config";
import { distance, LOUNGE_STOPS } from "@/components/admin/office/office-layout";
import type { Leisure, LoungeStop, OfficeActorId, Point } from "@/components/admin/office/office-layout";

export type AgentState = "SITTING_WORKING" | "STANDING_IDLE" | "WALKING" | "RESTING";
export type AgentStatus = { state: AgentState; activity: string };
// 라운지에 세울 사람 한 명의 정보
export type OfficeActor = {
  id: OfficeActorId;
  name: string;
  look: AgentLook;
};

const WALK_SPEED = 1.05; // m/s
const SIT_SECONDS = 0.8;
const ACTIVITY_SECONDS = 7;
const STAY_SECONDS = { min: 12, max: 22 };

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function staySeconds(): number {
  return STAY_SECONDS.min + Math.random() * (STAY_SECONDS.max - STAY_SECONDS.min);
}

// 라운지에서 쉬는 한 사람. 화면과 상관없이 위치·방향·동작만 계산한다.
// 자리가 하나면 계속 머물고, 둘 이상이면 쉬다가 다음 자리로 걸어간다. (RESTING ↔ WALKING)
export class AgentMachine {
  readonly agent: OfficeActor;
  held = false; // true면 자리를 옮기지 않는다 (머리 위에 버튼이 떠 있는 동안)
  state: AgentState = "RESTING";
  activity: string;
  position: Point;
  heading: number;
  sitting: number; // 0: 서 있음, 1: 앉아 있음
  hip: number | undefined; // 앉았을 때 엉덩이 높이
  leisure: Leisure | null;
  walkSpeed = 0;
  stateTime = 0;

  private readonly stops: LoungeStop[];
  private index = 0;
  private route: Point[] = [];
  private stayLeft = staySeconds();

  constructor(agent: OfficeActor) {
    this.agent = agent;
    this.stops = LOUNGE_STOPS[agent.id];
    const [first] = this.stops;
    this.position = { ...first.spot };
    this.heading = first.heading;
    this.sitting = first.hip === null ? 0 : 1;
    this.hip = first.hip ?? undefined;
    this.leisure = first.leisure;
    this.activity = first.activities[0];
  }

  get id(): OfficeActorId {
    return this.agent.id;
  }

  update(delta: number): void {
    this.stateTime += delta;
    if (this.state === "WALKING") {
      if (!this.held) this.walk(delta);
      else this.walkSpeed = 0;
      return;
    }
    const stop = this.stops[this.index];
    this.turn(stop.heading, delta);
    if (stop.hip !== null) this.sitting = Math.min(1, this.sitting + delta / SIT_SECONDS);
    this.leisure = stop.hip === null || this.sitting === 1 ? stop.leisure : null;
    this.activity = stop.activities[Math.floor(this.stateTime / ACTIVITY_SECONDS) % stop.activities.length];
    if (this.stops.length === 1 || this.held) return;
    this.stayLeft -= delta;
    if (this.stayLeft > 0) return;
    this.index = (this.index + 1) % this.stops.length;
    const next = this.stops[this.index];
    this.route = [...stop.path, next.spot];
    this.state = "WALKING";
    this.leisure = null;
    this.activity = "자리 옮기는 중";
  }

  private walk(delta: number): void {
    // 앉아 있었다면 먼저 일어난다.
    if (this.sitting > 0) {
      this.sitting = Math.max(0, this.sitting - delta / SIT_SECONDS);
      return;
    }
    const [target] = this.route;
    const gap = distance(this.position, target);
    if (gap < 0.02) {
      this.route.shift();
      if (this.route.length > 0) return;
      this.state = "RESTING";
      this.stateTime = 0;
      this.walkSpeed = 0;
      this.stayLeft = staySeconds();
      this.hip = this.stops[this.index].hip ?? undefined;
      return;
    }
    const direction = { x: (target.x - this.position.x) / gap, z: (target.z - this.position.z) / gap };
    this.turn(Math.atan2(direction.x, direction.z), delta);
    this.walkSpeed = WALK_SPEED;
    const step = Math.min(gap, WALK_SPEED * delta);
    this.position = { x: this.position.x + direction.x * step, z: this.position.z + direction.z * step };
  }

  private turn(target: number, delta: number): void {
    this.heading += angleBetween(this.heading, target) * (1 - Math.exp(-7 * delta));
  }
}
