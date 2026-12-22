import * as THREE from "three";
import type { AgentLook } from "@/lib/agents.config";
import type { AgentMachine } from "@/components/admin/office/agent-machine";

const HIP_STAND = 0.8;
const HIP_SIT = 0.52;
const THIGH = 0.35;
const SHIN = 0.36;
const UPPER_ARM = 0.24;
const FOREARM = 0.22;
const HIGHLIGHT = new THREE.Color("#ffd166");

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
  private readonly book: THREE.Group;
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
    this.book = this.buildBook();
    this.torso.add(this.book);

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

  update(machine: AgentMachine, time: number, delta: number, hovered: boolean): void {
    this.group.position.set(machine.position.x, 0, machine.position.z);
    this.group.rotation.y = machine.heading;

    this.stride += machine.walkSpeed * delta * 5.6;
    const target = this.targetPose(machine, time);
    const blend = delta === 0 ? 1 : 1 - Math.exp(-(machine.walkSpeed > 0.1 ? 18 : 9) * delta);
    for (const key of Object.keys(this.pose) as (keyof Pose)[]) {
      this.pose[key] += (target[key] - this.pose[key]) * blend;
    }
    this.applyPose();

    const sit = machine.sitting * machine.sitting * (3 - 2 * machine.sitting);
    const bounce = Math.abs(Math.cos(this.stride)) * 0.025 * machine.walkSpeed;
    const breath = Math.sin(time * 1.8 + this.group.id) * 0.004;
    this.body.position.y = HIP_STAND + (HIP_SIT - HIP_STAND) * sit + bounce + breath;

    const settled = machine.state === "RESTING";
    this.mug.visible = settled && machine.restSpot !== "bookshelf";
    this.book.visible = settled && machine.restSpot === "bookshelf";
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

  private targetPose(machine: AgentMachine | null, time: number): Pose {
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

    if (machine.state === "SITTING_WORKING" && sit > 0.6) {
      // 가끔 손을 멈추고 화면을 읽는다.
      const typing = Math.sin(time * 0.7 + machine.agent.name.length) > -0.6 ? 1 : 0;
      pose.armLeft = -0.62 + Math.sin(time * 13) * 0.035 * typing;
      pose.armRight = -0.62 + Math.sin(time * 13 + 2.1) * 0.035 * typing;
      pose.elbowLeft = -0.98 + Math.sin(time * 17) * 0.07 * typing;
      pose.elbowRight = -0.98 + Math.sin(time * 17 + 2.4) * 0.07 * typing;
      pose.spread = 0.02;
      pose.lean = 0.07;
      pose.headTilt = 0.1 + Math.sin(time * 0.9) * 0.03;
    } else if (machine.state === "STANDING_IDLE") {
      const cycle = machine.stateTime % 7;
      if (cycle > 0.6 && cycle < 3) {
        // 기지개
        pose.armLeft = -2.85;
        pose.armRight = -2.85;
        pose.elbowLeft = -0.25;
        pose.elbowRight = -0.25;
        pose.spread = 0.2;
        pose.lean = -0.1;
        pose.headTilt = -0.2;
      } else {
        pose.headTilt = Math.sin(time * 0.8) * 0.06;
      }
    } else if (machine.state === "RESTING" && machine.restSpot === "bookshelf") {
      pose.armLeft = -0.65;
      pose.armRight = -0.65;
      pose.elbowLeft = -1.15;
      pose.elbowRight = -1.15;
      pose.spread = -0.08;
      pose.headTilt = 0.32;
    } else if (machine.state === "RESTING") {
      // 컵을 들고 있다가 가끔 한 모금 마신다.
      const sip = Math.sin(time * 0.9) > 0.75;
      pose.armRight = sip ? -0.95 : -0.45;
      pose.elbowRight = sip ? -2 : -1.25;
      pose.headTilt = sip ? -0.12 : Math.sin(time * 0.7) * 0.05;
      if (sit > 0.6) {
        pose.armLeft = -0.35;
        pose.elbowLeft = -0.8;
        pose.lean = -0.12;
      }
    }
    return pose;
  }

  private applyPose(): void {
    const { pose } = this;
    this.armLeft.root.rotation.set(pose.armLeft, 0, pose.spread);
    this.armRight.root.rotation.set(pose.armRight, 0, -pose.spread);
    this.armLeft.joint.rotation.x = pose.elbowLeft;
    this.armRight.joint.rotation.x = pose.elbowRight;
    this.legLeft.root.rotation.x = pose.legLeft;
    this.legRight.root.rotation.x = pose.legRight;
    this.legLeft.joint.rotation.x = pose.kneeLeft;
    this.legRight.joint.rotation.x = pose.kneeRight;
    this.torso.rotation.x = pose.lean;
    this.head.rotation.x = pose.headTilt;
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

  private buildBook(): THREE.Group {
    const group = new THREE.Group();
    const cover = new THREE.MeshStandardMaterial({ color: "#35588f", roughness: 0.7 });
    const paper = new THREE.MeshStandardMaterial({ color: "#fbf8ef", roughness: 0.9 });
    for (const side of [-1, 1]) {
      const page = new THREE.Group();
      page.add(mesh(new THREE.BoxGeometry(0.13, 0.012, 0.18), cover, side * 0.066, 0, 0));
      page.add(mesh(new THREE.BoxGeometry(0.12, 0.014, 0.168), paper, side * 0.062, 0.01, 0));
      page.rotation.z = side * 0.22;
      group.add(page);
    }
    group.position.set(0, 0.2, 0.36);
    group.rotation.x = 0.5;
    group.visible = false;
    return group;
  }
}
