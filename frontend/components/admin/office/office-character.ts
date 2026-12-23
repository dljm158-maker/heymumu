import * as THREE from "three";
import type { AgentLook } from "@/lib/agents.config";
import type { AgentState } from "@/components/admin/office/agent-machine";
import type { Leisure, Point } from "@/components/admin/office/office-layout";

const HIP_STAND = 0.8;
const HIP_SIT = 0.52;
const THIGH = 0.35;
const SHIN = 0.36;
const UPPER_ARM = 0.24;
const FOREARM = 0.22;
const HIGHLIGHT = new THREE.Color("#ffd166");

// 사무실 룸에서 하는 스트레칭. recline은 의자에 앉은 채 기대는 기지개다.
export type StretchKind = "overhead" | "side-left" | "side-right" | "waist" | "neck" | "recline";
// 캐릭터를 그리는 데 필요한 움직임 정보
export type CharacterMotion = {
  agent: { name: string };
  state: AgentState;
  position: Point;
  heading: number;
  sitting: number; // 0: 서 있음, 1: 앉아 있음
  hip?: number; // 앉았을 때 엉덩이 높이. 없으면 사무용 의자 높이
  walkSpeed: number;
  stretch?: StretchKind | null; // 사무실에서 하는 스트레칭
  leisure?: Leisure | null; // 라운지에서 쉬는 동작
};

type Limb = { root: THREE.Group; joint: THREE.Group };
// 관절 각도(라디안). 음수면 앞으로 든다. spread는 팔을 옆으로 벌리는 정도다.
type Pose = {
  armLeft: number;
  armRight: number;
  elbowLeft: number;
  elbowRight: number;
  spread: number;
  legLeft: number;
  legRight: number;
  kneeLeft: number;
  kneeRight: number;
  lean: number;
  headTilt: number;
  sideLean: number; // 몸통을 옆으로 기울이는 정도
  headRoll: number;
  headTurn: number;
  elbowIn: number; // 팔꿈치를 안쪽으로 굽혀 두 손을 모으는 정도
  reach: number; // 기지개를 켤 때 팔을 쭉 뻗는 정도
};

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material);
  result.position.set(x, y, z);
  result.castShadow = true;
  result.receiveShadow = true;
  return result;
}

// 둥근 로우폴리 캐릭터 한 명. 앞은 +z, 발바닥은 y = 0이다.
export class OfficeCharacter {
  readonly group = new THREE.Group();
  readonly hitArea: THREE.Mesh;

  private readonly body = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly armLeft: Limb;
  private readonly armRight: Limb;
  private readonly legLeft: Limb;
  private readonly legRight: Limb;
  private readonly mug: THREE.Group;
  private readonly gamepad: THREE.Mesh;
  private readonly letter: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  private readonly ringMaterial: THREE.MeshBasicMaterial;
  private readonly materials: THREE.MeshStandardMaterial[] = [];
  private highlight = 0;
  private stride = 0;
  private pose: Pose;

  constructor(look: AgentLook) {
    const skin = this.material(look.skin, 0.65);
    const hair = this.material(look.hair, 0.55);
    const top = this.material(look.top, 0.85);
    const inner = this.material(look.inner, 0.85);
    const pants = this.material(look.pants, 0.85);
    const shoes = this.material(look.shoes, 0.5);

    this.group.add(this.body);
    this.body.add(mesh(new THREE.SphereGeometry(0.155, 20, 14).scale(1, 0.75, 0.82), pants));
    this.body.add(this.torso);
    this.buildTorso(look, top, inner, skin);
    this.buildHead(look, skin, hair);
    this.torso.add(this.head);

    this.armLeft = this.limb(UPPER_ARM, 0.056, FOREARM, 0.048, top);
    this.armRight = this.limb(UPPER_ARM, 0.056, FOREARM, 0.048, top);
    this.armLeft.root.position.set(0.185, 0.37, 0);
    this.armRight.root.position.set(-0.185, 0.37, 0);
    for (const arm of [this.armLeft, this.armRight]) {
      arm.joint.add(mesh(new THREE.SphereGeometry(0.052, 14, 10), skin, 0, -FOREARM - 0.03, 0));
      this.torso.add(arm.root);
    }

    this.legLeft = this.limb(THIGH, 0.08, SHIN, 0.064, pants);
    this.legRight = this.limb(THIGH, 0.08, SHIN, 0.064, pants);
    this.legLeft.root.position.set(0.08, 0, 0);
    this.legRight.root.position.set(-0.08, 0, 0);
    for (const leg of [this.legLeft, this.legRight]) {
      const shoe = new THREE.CapsuleGeometry(0.055, 0.1, 4, 12).rotateX(Math.PI / 2).scale(1, 0.8, 1);
      leg.joint.add(mesh(shoe, shoes, 0, -SHIN - 0.04, 0.04));
      this.body.add(leg.root);
    }

    this.mug = this.buildMug();
    this.armRight.joint.add(this.mug);
    this.gamepad = mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#22242a", roughness: 0.6 }), 0, 0.17, 0.3);
    this.letter = mesh(new THREE.BoxGeometry(0.2, 0.012, 0.14), new THREE.MeshStandardMaterial({ color: "#fbf8f0", roughness: 0.9 }), 0, 0.24, 0.3);
    this.letter.rotation.x = 0.7;
    this.torso.add(this.gamepad, this.letter);

    this.ringMaterial = new THREE.MeshBasicMaterial({ color: HIGHLIGHT, transparent: true, opacity: 0, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 40).rotateX(-Math.PI / 2), this.ringMaterial);
    this.ring.position.y = 0.015;
    this.group.add(this.ring);

    // 작은 팔다리를 정확히 누르지 않아도 되도록 몸 전체를 감싸는 보이지 않는 클릭 영역
    this.hitArea = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.3, 1.05, 4, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    );
    this.hitArea.position.y = 0.82;
    this.group.add(this.hitArea);

    this.pose = this.targetPose(null, 0);
  }

  // 머리 꼭대기 높이 (말풍선 위치)
  get headTop(): number {
    return this.body.position.y + 0.95;
  }

  update(machine: CharacterMotion, time: number, delta: number, hovered: boolean): void {
    this.group.position.set(machine.position.x, 0, machine.position.z);
    this.group.rotation.y = machine.heading;

    this.stride += machine.walkSpeed * delta * 5.6;
    const target = this.targetPose(machine, time);
    const blend = delta === 0 ? 1 : 1 - Math.exp(-(machine.walkSpeed > 0.1 ? 18 : machine.stretch ? 3.5 : 9) * delta);
    for (const key of Object.keys(this.pose) as (keyof Pose)[]) {
      this.pose[key] += (target[key] - this.pose[key]) * blend;
    }
    this.applyPose();

    const sit = machine.sitting * machine.sitting * (3 - 2 * machine.sitting);
    const bounce = Math.abs(Math.cos(this.stride)) * 0.025 * machine.walkSpeed;
    const breath = Math.sin(time * 1.8 + this.group.id) * 0.004;
    this.body.position.y = HIP_STAND + ((machine.hip ?? HIP_SIT) - HIP_STAND) * sit + bounce + breath;

    this.mug.visible = machine.leisure === "sip" || machine.leisure === "lounge";
    this.gamepad.visible = machine.leisure === "game";
    this.letter.visible = machine.leisure === "sort";
    this.updateHighlight(hovered, delta);
  }

  private updateHighlight(hovered: boolean, delta: number): void {
    const wanted = hovered ? 1 : 0;
    this.highlight = delta === 0 ? wanted : wanted + (this.highlight - wanted) * Math.exp(-12 * delta);
    this.materials.forEach((material) => {
      material.emissiveIntensity = this.highlight * 0.4;
    });
    this.ringMaterial.opacity = this.highlight * 0.9;
    this.ring.visible = this.highlight > 0.01;
    this.body.scale.setScalar(1 + this.highlight * 0.07);
  }

  private targetPose(machine: CharacterMotion | null, time: number): Pose {
    const pose: Pose = {
      armLeft: 0.02,
      armRight: 0.02,
      elbowLeft: -0.18,
      elbowRight: -0.18,
      spread: 0.12,
      legLeft: 0,
      legRight: 0,
      kneeLeft: 0,
      kneeRight: 0,
      lean: 0,
      headTilt: 0,
      sideLean: 0,
      headRoll: 0,
      headTurn: 0,
      elbowIn: 0,
      reach: 0,
    };
    if (!machine) return pose;

    if (machine.state === "WALKING" && machine.sitting === 0) {
      const amount = Math.min(1, machine.walkSpeed);
      const swing = Math.sin(this.stride) * amount;
      pose.legLeft = -swing * 0.55;
      pose.legRight = swing * 0.55;
      // 뒤에 있던 다리를 앞으로 옮길 때 무릎을 굽힌다.
      pose.kneeLeft = Math.max(0, Math.cos(this.stride)) * 0.75 * amount;
      pose.kneeRight = Math.max(0, -Math.cos(this.stride)) * 0.75 * amount;
      pose.armLeft = swing * 0.5;
      pose.armRight = -swing * 0.5;
      pose.elbowLeft = -0.45;
      pose.elbowRight = -0.45;
      pose.lean = 0.05 * amount;
      return pose;
    }

    // 앉은 정도에 맞춰 다리를 접는다.
    const sit = machine.sitting;
    pose.legLeft = -1.5 * sit;
    pose.legRight = -1.5 * sit;
    pose.kneeLeft = 1.45 * sit;
    pose.kneeRight = 1.45 * sit;
    pose.lean = Math.sin(sit * Math.PI) * 0.35;

    if (machine.stretch) {
      this.applyStretch(pose, machine.stretch, time);
    } else if (machine.leisure) {
      this.applyLeisure(pose, machine.leisure, time + machine.agent.name.length * 1.7);
    } else if (machine.state === "SITTING_WORKING" && sit > 0.6) {
      // 가끔 손을 멈추고 화면을 읽는다.
      const typing = Math.sin(time * 0.7 + machine.agent.name.length) > -0.6 ? 1 : 0;
      pose.armLeft = -0.62 + Math.sin(time * 13) * 0.035 * typing;
      pose.armRight = -0.62 + Math.sin(time * 13 + 2.1) * 0.035 * typing;
      pose.elbowLeft = -0.98 + Math.sin(time * 17) * 0.07 * typing;
      pose.elbowRight = -0.98 + Math.sin(time * 17 + 2.4) * 0.07 * typing;
      pose.spread = 0.02;
      pose.lean = 0.07;
      pose.headTilt = 0.1 + Math.sin(time * 0.9) * 0.03;
    }
    return pose;
  }

  private applyLeisure(pose: Pose, kind: Leisure, time: number): void {
    const slow = Math.sin(time * 0.8);
    pose.headTilt = slow * 0.05;
    if (kind === "sip" || kind === "lounge") {
      // 컵을 들고 있다가 가끔 한 모금 마신다.
      const sip = Math.sin(time * 0.9) > 0.7;
      pose.armRight = sip ? -0.95 : -0.45;
      pose.elbowRight = sip ? -2 : -1.25;
      if (sip) pose.headTilt = -0.12;
      pose.headTurn = Math.sin(time * 0.5) * 0.2;
      if (kind === "lounge") {
        // 소파에 기대 한 팔을 머리 뒤로 올린다.
        Object.assign(pose, { armLeft: -2.7, elbowLeft: -1.7, spread: 0.35, lean: -0.2, legLeft: -1.35, kneeLeft: 0.9 });
      }
    } else if (kind === "chat") {
      // 번갈아 손짓하며 이야기한다.
      const talking = Math.sin(time * 0.55) > 0 ? 1 : 0.25;
      pose.armLeft = -0.7 - Math.sin(time * 2.6) * 0.22 * talking;
      pose.armRight = -0.7 + Math.sin(time * 2.1 + 1) * 0.22 * talking;
      pose.elbowLeft = -0.95 + Math.sin(time * 3.1) * 0.25 * talking;
      pose.elbowRight = -0.95 - Math.sin(time * 2.8) * 0.25 * talking;
      pose.spread = 0.22;
      pose.lean = 0.05;
      pose.headTurn = slow * 0.18;
      pose.headTilt = Math.sin(time * 2.4) * 0.06 * talking;
    } else if (kind === "vend") {
      // 고르다가 버튼을 누른다.
      const press = Math.max(0, Math.sin(time * 1.4));
      pose.armRight = -1.05 - press * 0.4;
      pose.elbowRight = -0.75 + press * 0.55;
      pose.headTurn = Math.sin(time * 0.7) * 0.25;
    } else if (kind === "brew") {
      pose.armLeft = -0.95 + slow * 0.08;
      pose.armRight = -1.05 + Math.sin(time * 2.2) * 0.14;
      pose.elbowLeft = -0.5;
      pose.elbowRight = -0.45;
      pose.lean = 0.06;
      pose.headTilt = 0.16;
    } else if (kind === "game") {
      // 두 손으로 게임기를 쥐고 몸을 기울인다.
      Object.assign(pose, { armLeft: -0.55, armRight: -0.55, spread: -0.12, legLeft: -1.75, legRight: -1.7, kneeLeft: 1.2, kneeRight: 1 });
      pose.elbowLeft = -1 + Math.sin(time * 9) * 0.05;
      pose.elbowRight = -1 + Math.sin(time * 11 + 1) * 0.05;
      pose.sideLean = Math.sin(time * 1.3) * 0.1;
      pose.lean = 0.02 + slow * 0.05;
    } else {
      // 편지를 들여다보고 넘긴다.
      pose.armLeft = -0.65;
      pose.armRight = -0.65 + Math.sin(time * 2) * 0.12;
      pose.elbowLeft = -1.1;
      pose.elbowRight = -1.1 + Math.sin(time * 2) * 0.25;
      pose.spread = -0.05;
      pose.headTilt = 0.26 + slow * 0.05;
    }
  }

  private applyStretch(pose: Pose, kind: StretchKind, time: number): void {
    const sway = Math.sin(time * 1.6);
    if (kind === "neck") {
      // 허리에 손을 얹고 목 돌리기
      Object.assign(pose, { armLeft: 0.25, armRight: 0.25, elbowLeft: -1.35, elbowRight: -1.35, spread: 0.55 });
      pose.headRoll = Math.cos(time * 2.2) * 0.3;
      pose.headTilt = Math.sin(time * 2.2) * 0.22;
      pose.headTurn = Math.cos(time * 2.2) * 0.25;
      return;
    }
    // 두 팔을 머리 위로 뻗어 손을 모은다. 팔꿈치를 바깥으로 벌려 얼굴을 가리지 않는다.
    Object.assign(pose, { armLeft: -3.2, armRight: -3.2, elbowLeft: 0, elbowRight: 0, spread: 0.32, elbowIn: 0.95, reach: 1 });
    pose.lean = -0.06 + sway * 0.02;
    if (kind === "side-left" || kind === "side-right") {
      const side = kind === "side-left" ? 1 : -1;
      pose.sideLean = side * (0.38 + sway * 0.05);
      pose.headRoll = side * 0.12;
    } else if (kind === "waist") {
      // 허리 젖히기
      pose.lean = -0.36 + sway * 0.05;
      pose.headTilt = -0.25;
      pose.elbowIn = 0.4;
    } else if (kind === "recline") {
      pose.lean = -0.34 + sway * 0.04;
      pose.headTilt = -0.12;
      pose.armLeft = -2.9;
      pose.armRight = -2.9;
      pose.elbowIn = 0.55;
      pose.legLeft = -1.35 + sway * 0.04;
      pose.legRight = -1.35 - sway * 0.04;
      pose.kneeLeft = 0.75;
      pose.kneeRight = 0.95;
    } else {
      pose.armLeft += sway * 0.06;
      pose.armRight += sway * 0.06;
      pose.headTilt = -0.16;
    }
  }

  private applyPose(): void {
    const { pose } = this;
    this.armLeft.root.rotation.set(pose.armLeft, 0, pose.spread);
    this.armRight.root.rotation.set(pose.armRight, 0, -pose.spread);
    this.armLeft.joint.rotation.set(pose.elbowLeft, 0, -pose.elbowIn);
    this.armRight.joint.rotation.set(pose.elbowRight, 0, pose.elbowIn);
    this.armLeft.root.scale.setScalar(1 + pose.reach * 0.2);
    this.armRight.root.scale.setScalar(1 + pose.reach * 0.2);
    this.legLeft.root.rotation.x = pose.legLeft;
    this.legRight.root.rotation.x = pose.legRight;
    this.legLeft.joint.rotation.x = pose.kneeLeft;
    this.legRight.joint.rotation.x = pose.kneeRight;
    this.torso.rotation.set(pose.lean, 0, pose.sideLean);
    this.head.rotation.set(pose.headTilt, pose.headTurn, pose.headRoll);
  }

  private material(color: string, roughness: number): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({ color, roughness, emissive: color, emissiveIntensity: 0 });
    this.materials.push(material);
    return material;
  }

  private limb(upper: number, upperRadius: number, lower: number, lowerRadius: number, material: THREE.Material): Limb {
    const root = new THREE.Group();
    const joint = new THREE.Group();
    root.add(mesh(new THREE.CapsuleGeometry(upperRadius, upper - 0.02, 5, 14), material, 0, -upper / 2, 0));
    joint.position.y = -upper;
    joint.add(mesh(new THREE.CapsuleGeometry(lowerRadius, lower - 0.02, 5, 14), material, 0, -lower / 2, 0));
    root.add(joint);
    return { root, joint };
  }

  private buildTorso(look: AgentLook, top: THREE.Material, inner: THREE.Material, skin: THREE.Material): void {
    this.torso.add(mesh(new THREE.CapsuleGeometry(0.15, 0.2, 8, 22).scale(1.08, 1, 0.8), top, 0, 0.22, 0));
    this.torso.add(mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.1, 14), skin, 0, 0.475, 0));
    if (look.cardigan) {
      // 앞이 열린 가디건: 가운데에 안에 입은 옷이 보인다.
      this.torso.add(mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 16).scale(0.8, 1, 0.5), inner, 0, 0.23, 0.095));
      this.torso.add(mesh(new THREE.CylinderGeometry(0.166, 0.178, 0.12, 22, 1, true).scale(1, 1, 0.82), top, 0, 0.02, 0));
    }
    this.torso.add(mesh(new THREE.TorusGeometry(0.066, 0.02, 8, 20).rotateX(Math.PI / 2), inner, 0, 0.435, 0.004));
    if (look.hairStyle === "side") {
      // 니트 안에 입은 셔츠 깃
      for (const side of [-1, 1]) {
        const flap = mesh(new THREE.BoxGeometry(0.07, 0.05, 0.014), inner, side * 0.036, 0.41, 0.098);
        flap.rotation.set(-0.45, 0, side * -0.6);
        this.torso.add(flap);
      }
    }
  }

  private buildHead(look: AgentLook, skin: THREE.Material, hair: THREE.Material): void {
    this.head.position.y = 0.5;
    const centerY = 0.17;
    this.head.add(mesh(new THREE.SphereGeometry(0.168, 28, 20).scale(0.96, 1.06, 0.95), skin, 0, centerY, 0));

    const dark = this.material("#2a1d18", 0.35);
    const lips = this.material("#c96f62", 0.6);
    for (const side of [-1, 1]) {
      this.head.add(mesh(new THREE.SphereGeometry(0.03, 12, 10).scale(0.5, 1, 0.8), skin, side * 0.163, centerY - 0.01, 0));
      const eye = mesh(new THREE.SphereGeometry(0.0185, 12, 10).scale(0.85, 1.2, 0.5), dark, side * 0.056, centerY - 0.002, 0.153);
      const brow = mesh(new THREE.CapsuleGeometry(0.0055, 0.032, 3, 8).rotateZ(Math.PI / 2), hair, side * 0.057, centerY + 0.045, 0.151);
      brow.rotation.z = side * -0.12;
      this.head.add(eye, brow);
    }
    this.head.add(mesh(new THREE.SphereGeometry(0.017, 10, 8), skin, 0, centerY - 0.032, 0.163));
    const mouth = mesh(new THREE.TorusGeometry(0.026, 0.005, 6, 14, Math.PI), lips, 0, centerY - 0.066, 0.148);
    mouth.rotation.z = Math.PI;
    this.head.add(mouth);

    // 머리카락: 뒤로 기울인 반구 + 스타일별 덩어리
    const capShape = new THREE.SphereGeometry(0.184, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(0.99, 1.06, 1);
    const cap = mesh(capShape, hair, 0, centerY + 0.012, -0.012);
    cap.rotation.x = -0.42;
    this.head.add(cap);
    const lump = (radius: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) =>
      this.head.add(mesh(new THREE.SphereGeometry(radius, 18, 14).scale(sx, sy, sz), hair, x, y, z));
    if (look.hairStyle === "short") {
      lump(0.075, 0.05, centerY + 0.142, 0.095, 1.35, 0.55, 0.8);
      lump(0.065, -0.07, centerY + 0.135, 0.09, 1.1, 0.55, 0.8);
      lump(0.12, 0, centerY - 0.01, -0.085, 1.15, 1.05, 0.7);
    } else if (look.hairStyle === "side") {
      lump(0.09, -0.045, centerY + 0.15, 0.09, 1.5, 0.6, 0.8);
      lump(0.055, 0.1, centerY + 0.125, 0.08, 0.9, 0.7, 0.8);
      lump(0.12, 0, centerY - 0.01, -0.085, 1.15, 1.05, 0.7);
    } else {
      // 단발(bob)은 턱선, 긴 머리(long)는 어깨 아래까지 내려온다.
      const length = look.hairStyle === "long" ? 0.24 : 0.12;
      lump(0.08, 0.06, centerY + 0.125, 0.1, 1.2, 0.6, 0.65);
      lump(0.08, -0.07, centerY + 0.12, 0.098, 1.1, 0.6, 0.65);
      const back = new THREE.CapsuleGeometry(0.15, length, 8, 22).scale(1.08, 1, 0.62);
      this.head.add(mesh(back, hair, 0, centerY - length * 0.55, -0.085));
      for (const side of [-1, 1]) {
        const lock = new THREE.CapsuleGeometry(0.043, length + 0.08, 6, 14);
        this.head.add(mesh(lock, hair, side * 0.152, centerY - length * 0.4, 0.02));
      }
    }

    if (look.hat) {
      // 야구 모자: 머리 위 반구 + 앞으로 나온 챙
      const hat = this.material(look.hat, 0.7);
      const crown = new THREE.SphereGeometry(0.19, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1);
      this.head.add(mesh(crown, hat, 0, centerY + 0.06, -0.005));
      const brim = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.014, 20, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.1), hat, 0, centerY + 0.065, 0.12);
      this.head.add(brim);
    }
    if (look.glasses) {
      const frame = this.material("#2a2a30", 0.4);
      for (const side of [-1, 1]) {
        this.head.add(mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 18), frame, side * 0.057, centerY - 0.002, 0.16));
      }
      this.head.add(mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), frame, 0, centerY + 0.004, 0.165));
    }
  }

  private buildMug(): THREE.Group {
    const group = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: "#f7f7f4", roughness: 0.4 });
    const coffee = new THREE.MeshStandardMaterial({ color: "#4b2e1f", roughness: 0.4 });
    group.add(mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.085, 16), white));
    group.add(mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.004, 16), coffee, 0, 0.042, 0));
    // 팔이 앞으로 굽은 상태에서 컵이 똑바로 서도록 돌려 둔다.
    group.position.set(0, -FOREARM - 0.05, 0.06);
    group.rotation.x = 1.7;
    group.visible = false;
    return group;
  }
}
