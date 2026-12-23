import type { AgentState } from "@/components/admin/office/agent-machine";
import type { StretchKind } from "@/components/admin/office/office-character";
import { distance } from "@/components/admin/office/office-layout";
import type { Point } from "@/components/admin/office/office-layout";
import type { FloorRoom } from "@/components/office/floor/floor-layout";

const WALK_SPEED = 1.1; // m/s
const SIT_SECONDS = 0.8;
const STRETCHES: StretchKind[] = ["overhead", "side-left", "side-right", "waist", "neck"];
const STRETCH_SECONDS = 2.8;
const WORK_SECONDS = { min: 12, max: 24 };
const BREAK_SECONDS = STRETCH_SECONDS * 3;

export type MotionInput = {
  occupied: boolean; // 사람이 들어온 룸인지
  away: boolean; // 한동안 입력이 없는지 (내 룸에서만 알 수 있다)
  hovered: boolean;
};

function angleBetween(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// 룸 하나의 아바타 상태. 화면과 상관없이 위치·방향·동작만 계산한다.
//   업무(앉아서 타이핑) → 일어나 걷기 → 스트레칭 → 자리로
// 사람이 있으면 업무를 하다가 가끔 쉬고, 빈 룸이거나 입력이 없으면 계속 스트레칭한다.
export class FloorMotion {
  readonly agent: { name: string };
  state: AgentState = "STANDING_IDLE";
  stretch: StretchKind | null = null;
  position: Point;
  heading: number;
  sitting: number;
  walkSpeed = 0;
  stateTime = 0;

  private readonly room: FloorRoom;
  private workLeft: number;
  private breakLeft = 0;
  private stretchTime: number;

  constructor(room: FloorRoom, name: string, index: number, occupied: boolean) {
    this.room = room;
    this.agent = { name };
    const seated = occupied || room.seatedStretch;
    this.position = { ...(seated ? room.seat : room.stand) };
    this.heading = seated ? room.seatHeading : 0;
    this.sitting = seated ? 1 : 0;
    this.workLeft = 5 + index * 2.5;
    // 룸마다 다른 동작으로 시작한다.
    this.stretchTime = index * STRETCH_SECONDS;
    this.update(0, { occupied, away: false, hovered: false });
  }

  update(delta: number, { occupied, away, hovered }: MotionInput): void {
    this.stateTime += delta;
    const resting = !occupied || away || this.breakLeft > 0;
    if (this.breakLeft > 0) {
      this.breakLeft -= delta;
    } else if (!resting) {
      this.workLeft -= delta;
      if (this.workLeft <= 0) {
        this.breakLeft = BREAK_SECONDS + (this.room.seatedStretch ? 0 : 4); // 걸어가는 시간
        this.workLeft = WORK_SECONDS.min + Math.random() * (WORK_SECONDS.max - WORK_SECONDS.min);
      }
    }

    const target = resting && !this.room.seatedStretch ? this.room.stand : this.room.seat;
    if (distance(this.position, target) > 0.01) {
      this.stretch = null;
      this.move(target, delta);
      return;
    }
    this.walkSpeed = 0;
    if (target === this.room.stand) {
      this.state = "STANDING_IDLE";
      this.turn(0, delta);
      this.stretchTime += delta;
      this.stretch = STRETCHES[Math.floor(this.stretchTime / STRETCH_SECONDS) % STRETCHES.length];
      return;
    }
    this.state = "SITTING_WORKING";
    // 의자에 기대 쉬는 사람은 의자를 돌려 앞을 비스듬히 본다.
    const reclining = resting || hovered;
    const heading = resting && this.room.seatedStretch ? 0.55 : this.room.seatHeading;
    this.turn(heading, delta);
    if (Math.abs(angleBetween(this.heading, heading)) < 0.3 || this.sitting > 0) this.sitting = Math.min(1, this.sitting + delta / SIT_SECONDS);
    this.stretch = reclining && this.sitting === 1 ? "recline" : null;
  }

  private move(target: Point, delta: number): void {
    // 앉아 있었다면 먼저 일어난다.
    if (this.sitting > 0) {
      this.state = "SITTING_WORKING";
      this.sitting = Math.max(0, this.sitting - delta / SIT_SECONDS);
      return;
    }
    this.state = "WALKING";
    const gap = distance(this.position, target);
    const direction = { x: (target.x - this.position.x) / gap, z: (target.z - this.position.z) / gap };
    this.turn(Math.atan2(direction.x, direction.z), delta);
    this.walkSpeed = WALK_SPEED;
    const step = Math.min(gap, WALK_SPEED * delta);
    this.position = { x: this.position.x + direction.x * step, z: this.position.z + direction.z * step };
  }

  private turn(target: number, delta: number): void {
    // 처음 그릴 때(delta 0)는 이미 정한 방향을 그대로 쓴다.
    this.heading += angleBetween(this.heading, target) * (1 - Math.exp(-6 * delta));
  }
}
