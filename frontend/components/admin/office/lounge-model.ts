import * as THREE from "three";
import { GAME_ZONE, HALL, LANDMARKS, LOW_WALL_HEIGHT, MAIL_ZONE, WALL_HEIGHT } from "@/components/admin/office/office-layout";
import type { Point } from "@/components/admin/office/office-layout";
import {
  artPrintTexture,
  clockTexture,
  gameTexture,
  menuTexture,
  posterTexture,
  vendingTexture,
} from "@/components/admin/office/lounge-textures";
import {
  box,
  buildPlant,
  createMaterials,
  cylinder,
  DESK_TOP,
  floorPlane,
  group,
  place,
  plane,
  rounded,
  standard,
  textured,
} from "@/components/admin/office/office-room";
import type { Materials } from "@/components/admin/office/office-room";
import { fabricTexture, floorTexture } from "@/components/admin/office/office-textures";

type Kit = Materials & { wall: THREE.Material; walnut: THREE.Material; panel: THREE.Material; glass: THREE.Material; paper: THREE.Material };

const THICK = 0.2;
const FACE_X = Math.PI / 2; // 왼쪽 벽(+x를 본다)에 붙는 가구의 방향
const CORAL = "#d9705c";
const TEAL = "#6fa39c";
const YELLOW = "#e6b23c";

function put(item: THREE.Group, x: number, z: number, turn = 0, y = 0, scale = 1): THREE.Group {
  item.position.set(x, y, z);
  item.rotation.y = turn;
  item.scale.setScalar(scale);
  return item;
}

// --- 바닥과 벽 ---

const OUTLINE: Point[] = [
  { x: HALL.minX, z: HALL.minZ },
  { x: HALL.maxX, z: HALL.minZ },
  { x: HALL.maxX, z: MAIL_ZONE.minZ },
  { x: MAIL_ZONE.maxX, z: MAIL_ZONE.minZ },
  { x: MAIL_ZONE.maxX, z: MAIL_ZONE.maxZ },
  { x: HALL.maxX, z: MAIL_ZONE.maxZ },
  { x: HALL.maxX, z: HALL.maxZ },
  { x: GAME_ZONE.maxX, z: HALL.maxZ },
  { x: GAME_ZONE.maxX, z: GAME_ZONE.maxZ },
  { x: GAME_ZONE.minX, z: GAME_ZONE.maxZ },
  { x: GAME_ZONE.minX, z: HALL.maxZ },
  { x: HALL.minX, z: HALL.maxZ },
];

function wall(kit: Kit, x1: number, z1: number, x2: number, z2: number, height: number): THREE.Group {
  const length = Math.hypot(x2 - x1, z2 - z1) + THICK;
  const item = group(box(length, height + 0.32, THICK, kit.wall, 0, -0.32, 0), box(length + 0.04, 0.05, THICK + 0.05, kit.white, 0, height, 0));
  return put(item, (x1 + x2) / 2, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1));
}

// 나무 틀 유리 난간
function railing(kit: Kit, x1: number, z1: number, x2: number, z2: number): THREE.Group {
  const length = Math.hypot(x2 - x1, z2 - z1);
  const item = group(box(length, 0.08, 0.1, kit.walnut, 0, 0, 0), box(length, 0.08, 0.12, kit.walnut, 0, 0.92, 0), box(length, 0.84, 0.03, kit.glass, 0, 0.08, 0, false));
  const posts = Math.max(1, Math.round(length / 1.4));
  for (let index = 0; index <= posts; index += 1) item.add(box(0.09, 1, 0.11, kit.walnut, -length / 2 + (length * index) / posts, 0, 0));
  return put(item, (x1 + x2) / 2, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1));
}

function buildShell(kit: Kit): THREE.Group {
  const outline = new THREE.Shape(OUTLINE.map(({ x, z }) => new THREE.Vector2(x, -z)));
  const wood = textured(floorTexture(1), 0.8);
  // 도형의 무늬 좌표는 m 단위다. 한 장이 2m가 되게 맞춘다.
  wood.map?.repeat.set(0.5, 0.5);
  wood.color.set("#ffeed6");
  const floor = place(new THREE.ShapeGeometry(outline), wood, 0, 0.002, 0, false);
  const slab = place(new THREE.ExtrudeGeometry(outline, { depth: 0.32, bevelEnabled: false }), kit.wall, 0, -0.32, 0);
  floor.rotation.x = -Math.PI / 2;
  slab.rotation.x = -Math.PI / 2;
  const half = THICK / 2;
  const { minX, maxX, minZ, maxZ } = HALL;
  return group(
    floor,
    slab,
    wall(kit, minX - half, minZ - half, minX - half, maxZ, WALL_HEIGHT),
    wall(kit, minX - half, minZ - half, maxX, minZ - half, WALL_HEIGHT),
    // 커피 바와 간식 진열대 사이의 기둥
    box(0.55, WALL_HEIGHT, 0.5, kit.wall, minX + 0.27, 0, -3.05),
    box(0.6, 0.05, 0.55, kit.white, minX + 0.27, WALL_HEIGHT, -3.05),
    wall(kit, GAME_ZONE.minX, GAME_ZONE.minZ, GAME_ZONE.maxX, GAME_ZONE.minZ, LOW_WALL_HEIGHT),
    wall(kit, GAME_ZONE.minX, GAME_ZONE.minZ, GAME_ZONE.minX, GAME_ZONE.maxZ - half, LOW_WALL_HEIGHT),
    wall(kit, MAIL_ZONE.minX, MAIL_ZONE.minZ, MAIL_ZONE.maxX - half, MAIL_ZONE.minZ, LOW_WALL_HEIGHT),
    wall(kit, MAIL_ZONE.minX, MAIL_ZONE.minZ, MAIL_ZONE.minX, -1.4, LOW_WALL_HEIGHT),
    railing(kit, minX, maxZ - 0.06, GAME_ZONE.minX - 0.1, maxZ - 0.06),
    railing(kit, GAME_ZONE.maxX + 0.1, maxZ - 0.06, maxX - 0.06, maxZ - 0.06),
    railing(kit, maxX - 0.06, maxZ - 0.06, maxX - 0.06, MAIL_ZONE.maxZ),
    railing(kit, maxX - 0.06, minZ, maxX - 0.06, MAIL_ZONE.minZ - 0.1),
  );
}

// --- 함께 쓰는 소품 ---

function picture(kit: Kit, map: THREE.Texture, w: number, h: number): THREE.Group {
  return group(box(w + 0.09, h + 0.09, 0.05, kit.wood, 0, -(h + 0.09) / 2, 0), plane(w, h, textured(map, 0.7), 0, 0, 0.03));
}

function mug(color: THREE.Material): THREE.Group {
  return group(cylinder(0.045, 0.036, 0.08, color, 0, 0, 0, 14));
}

function coffeeCup(kit: Kit): THREE.Group {
  return group(cylinder(0.09, 0.07, 0.012, kit.white, 0, 0, 0, 18), cylinder(0.05, 0.035, 0.06, kit.white, 0, 0.012, 0, 16), cylinder(0.042, 0.042, 0.004, kit.darkWood, 0, 0.07, 0, 16));
}

// 컵, 원두 봉투, 화분을 올린 벽 선반
function wallShelf(kit: Kit, width: number, items: ("mug" | "bag" | "plant")[]): THREE.Group {
  const shelf = group(box(width, 0.05, 0.28, kit.walnut, 0, 0, 0.14));
  const bag = standard("#b98a58", 0.9);
  items.forEach((kind, index) => {
    const x = -width / 2 + (width * (index + 0.5)) / items.length;
    if (kind === "mug") shelf.add(put(mug(kit.white), x, 0.14, 0, 0.05, 1.5));
    else if (kind === "bag") shelf.add(rounded(0.14, 0.2, 0.1, 0.02, bag, x, 0.05, 0.14));
    else shelf.add(put(buildPlant(0, 0, 1), x, 0.14, index, 0.05, 0.3));
  });
  return shelf;
}

// 다리가 벌어진 나무 다리 카페 의자. 앞이 +z다.
function cafeChair(kit: Kit, color: string): THREE.Group {
  const shell = standard(color, 0.7);
  const chair = group(rounded(0.46, 0.06, 0.44, 0.03, shell, 0, 0.42, 0));
  const back = group(rounded(0.44, 0.46, 0.05, 0.025, shell, 0, 0, 0));
  back.position.set(0, 0.44, -0.2);
  back.rotation.x = -0.16;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const leg = cylinder(0.02, 0.014, 0.44, kit.walnut, 0, -0.22, 0, 8);
      leg.position.set(x * 0.19, 0.21, z * 0.18);
      leg.rotation.set(z * -0.16, 0, x * 0.16);
      chair.add(leg);
    }
  }
  return chair.add(back);
}

// 둥근 카페 테이블과 그 둘레의 의자. chairs는 [각도, 색]이다.
function cafeTable(kit: Kit, radius: number, chairs: [number, string][]): THREE.Group {
  const table = group(cylinder(radius, radius, 0.06, kit.walnut, 0, DESK_TOP - 0.06, 0, 40), cylinder(0.05, 0.05, DESK_TOP - 0.06, kit.black, 0, 0, 0, 14), cylinder(0.3, 0.34, 0.04, kit.black, 0, 0, 0, 28));
  for (const [angle, color] of chairs) {
    const reach = radius + 0.32;
    table.add(put(cafeChair(kit, color), Math.sin(angle) * reach, Math.cos(angle) * reach, angle + Math.PI));
  }
  return table;
}

// 앞이 +z인 베이지 소파. seats가 1이면 안락의자다.
function sofa(seats: 1 | 2, pillows: string[]): THREE.Group {
  const fabric = standard("#d8c8b8", 0.95);
  const cushion = standard("#e6d8c9", 0.95);
  const inner = seats * 0.72;
  const width = inner + 0.36;
  const item = group(rounded(width, 0.24, 0.86, 0.06, fabric, 0, 0.1, 0), rounded(width, 0.68, 0.22, 0.09, fabric, 0, 0.16, -0.34));
  for (const side of [-1, 1]) item.add(rounded(0.2, 0.46, 0.84, 0.08, fabric, side * (width / 2 - 0.09), 0.12, 0));
  for (let seat = 0; seat < seats; seat += 1) {
    const x = (seat - (seats - 1) / 2) * 0.72;
    item.add(rounded(0.7, 0.14, 0.64, 0.05, cushion, x, 0.32, 0.08));
  }
  pillows.forEach((color, index) => {
    const pillow = rounded(0.36, 0.34, 0.12, 0.05, standard(color, 0.95), 0, 0, 0);
    pillow.position.set(pillows.length === 1 ? 0 : (index ? 1 : -1) * (inner / 2 - 0.16), 0.62, -0.12);
    pillow.rotation.set(-0.3, index ? -0.35 : 0.35, 0);
    item.add(pillow);
  });
  return item;
}

function cabinet(kit: Kit, width: number, height: number, depth: number, doors: number): THREE.Group {
  const item = group(box(width, height, depth, kit.walnut, 0, 0, 0), box(width + 0.06, 0.06, depth + 0.06, kit.wood, 0, height, 0));
  for (let door = 0; door < doors; door += 1) {
    const w = width / doors;
    const x = -width / 2 + w * (door + 0.5);
    item.add(box(w - 0.05, height - 0.14, 0.02, kit.panel, x, 0.08, depth / 2 + 0.005, false), box(0.03, 0.14, 0.03, kit.metal, x + w / 2 - 0.1, height - 0.3, depth / 2 + 0.02, false));
  }
  return item;
}

// --- 커피 바 ---

function espressoMachine(kit: Kit): THREE.Group {
  const machine = group(
    rounded(0.8, 0.16, 0.5, 0.03, kit.black, 0, 0, 0),
    rounded(0.8, 0.3, 0.3, 0.03, kit.metal, 0, 0.14, -0.1),
    rounded(0.84, 0.16, 0.5, 0.04, kit.metal, 0, 0.42, 0),
    box(0.7, 0.05, 0.01, kit.black, 0, 0.47, 0.255, false),
  );
  for (const x of [-0.2, 0.2]) machine.add(cylinder(0.05, 0.05, 0.07, kit.black, x, 0.35, 0.14, 14), put(mug(kit.white), x, 0.14, 0, 0.16));
  for (let index = 0; index < 8; index += 1) machine.add(put(mug(kit.white), -0.28 + (index % 4) * 0.19, index < 4 ? -0.1 : 0.08, 0, 0.58));
  return machine;
}

function buildCoffeeBar(kit: Kit): THREE.Group {
  const left = HALL.minX;
  const top = 0.94;
  const counter = cabinet(kit, 4.6, 0.88, 0.66, 6);
  const syrup = ["#a8632c", "#7a3c22", "#d9a441", "#8a4a2a"].map((color) => standard(color, 0.25));
  // counter의 +x는 화면 위쪽(-z)이다.
  counter.add(
    put(espressoMachine(kit), 1.3, 0, 0, top),
    box(0.62, 0.02, 0.42, kit.metal, -0.75, top, 0.02),
    box(0.5, 0.012, 0.3, kit.black, -0.75, top + 0.015, 0.02, false),
    cylinder(0.02, 0.02, 0.26, kit.metal, -0.75, top, -0.2, 10),
    // 원두 그라인더
    box(0.2, 0.32, 0.26, kit.black, 0.55, top, 0),
    cylinder(0.12, 0.06, 0.18, syrup[1], 0.55, top + 0.32, 0, 16),
  );
  syrup.forEach((color, index) => counter.add(cylinder(0.045, 0.05, 0.22, color, -0.25 + index * 0.13, top, -0.12, 12), cylinder(0.014, 0.02, 0.08, kit.white, -0.25 + index * 0.13, top + 0.22, -0.12, 8)));
  for (let index = 0; index < 6; index += 1) counter.add(cylinder(0.12, 0.12, 0.1, kit.metal, -1.95 + (index % 3) * 0.28, top + Math.floor(index / 3) * 0.1, 0, 18));

  const fridge = group(rounded(0.82, 1.75, 0.72, 0.04, kit.metal, 0, 0, 0), box(0.78, 0.015, 0.02, kit.black, 0, 1.15, 0.36, false));
  for (const y of [0.75, 1.25]) fridge.add(box(0.03, 0.3, 0.04, kit.black, -0.3, y, 0.38, false));

  // 손님 쪽 긴 바. 원두 병, 계산대, 드리퍼, 쿠키 병을 올린다.
  const jar = new THREE.MeshStandardMaterial({ color: "#c9a77c", roughness: 0.25 });
  const bar = group(box(5.4, 0.98, 0.66, kit.walnut, 0, 0, 0), box(5.6, 0.07, 0.86, kit.wood, 0, 0.98, 0));
  for (let index = 0; index < 9; index += 1) bar.add(box(0.55, 0.8, 0.02, kit.panel, -2.4 + index * 0.6, 0.1, 0.335, false));
  for (const x of [-2.4, -2.18, -1.96]) bar.add(cylinder(0.09, 0.09, 0.2, jar, x, 1.05, 0.1, 16), cylinder(0.092, 0.092, 0.03, kit.wood, x, 1.25, 0.1, 16));
  const tablet = rounded(0.36, 0.26, 0.03, 0.01, kit.black, -1.45, 1.08, -0.1);
  tablet.rotation.x = 0.35;
  bar.add(tablet, cylinder(0.05, 0.09, 0.16, jar, -0.5, 1.05, 0, 16), cylinder(0.09, 0.03, 0.1, kit.white, -0.5, 1.21, 0, 16));
  bar.add(put(mug(kit.black), -0.9, 0.1, 0, 1.05), put(coffeeCup(kit), 1.2, 0.05, 0, 1.05));
  for (const x of [2.05, 2.35]) bar.add(cylinder(0.12, 0.12, 0.24, kit.glass, x, 1.05, 0, 18), cylinder(0.1, 0.1, 0.12, standard("#c98a4a", 0.9), x, 1.06, 0, 16), cylinder(0.125, 0.125, 0.03, kit.wood, x, 1.29, 0, 18));

  const item = group(
    put(counter, left + 0.36, 1.2, FACE_X),
    put(fridge, left + 0.4, -1.75, FACE_X),
    put(bar, -4.05, 0.5, FACE_X),
    put(wallShelf(kit, 1.5, ["plant", "mug", "bag", "bag"]), left, 2.7, FACE_X, 1.95),
    put(wallShelf(kit, 1.5, ["mug", "mug", "mug", "bag"]), left, 2.7, FACE_X, 1.5),
    put(group(box(1.6, 1.15, 0.05, kit.walnut, 0, -0.575, 0), plane(1.5, 1.05, textured(menuTexture(), 0.9), 0, 0, 0.03)), left + 0.03, 0.85, FACE_X, 2),
  );
  // 바 의자
  for (const z of [2.6, 1.6, 0.6, -0.4, -1.4]) {
    const stool = group(cylinder(0.2, 0.18, 0.06, kit.walnut, 0, 0.7, 0, 24), place(new THREE.TorusGeometry(0.17, 0.012, 6, 24).rotateX(Math.PI / 2), kit.metal, 0, 0.28, 0));
    for (let leg = 0; leg < 4; leg += 1) {
      const angle = Math.PI / 4 + (leg * Math.PI) / 2;
      const post = box(0.035, 0.72, 0.035, kit.walnut, Math.sin(angle) * 0.17, 0, Math.cos(angle) * 0.17);
      stool.add(post);
    }
    item.add(put(stool, -3.1, z));
  }
  // 천장에서 내려온 조명
  const shade = new THREE.MeshStandardMaterial({ color: "#fff2d6", emissive: "#ffcf87", emissiveIntensity: 0.9, roughness: 0.4 });
  for (const z of [2.6, 1.1, -0.4, -1.9]) {
    item.add(cylinder(0.008, 0.008, 1.3, kit.black, -4.05, 2.35, z, 6), cylinder(0.05, 0.16, 0.2, shade, -4.05, 2.16, z, 24), cylinder(0.055, 0.055, 0.05, kit.walnut, -4.05, 2.34, z, 16));
  }
  return item;
}

// --- 자판기와 탕비 코너 ---

function vendingMachine(kind: "drink" | "snack", body: THREE.Material): THREE.Group {
  return group(rounded(1.15, 2.05, 0.85, 0.04, body, 0, 0, 0), plane(1.06, 1.92, new THREE.MeshBasicMaterial({ map: vendingTexture(kind), toneMapped: false }), 0, 1.04, 0.43));
}

function buildPantry(kit: Kit): THREE.Group {
  const back = HALL.minZ;
  // 정수기
  const water = new THREE.MeshStandardMaterial({ color: "#6fb7ea", roughness: 0.15, transparent: true, opacity: 0.85 });
  const dispenser = group(rounded(0.42, 1, 0.42, 0.03, kit.white, 0, 0, 0), cylinder(0.17, 0.17, 0.36, water, 0, 1.02, 0, 24), box(0.26, 0.22, 0.02, kit.metal, 0, 0.62, 0.21, false));
  for (const [x, color] of [[-0.06, "#3f86dd"], [0.06, "#e4574f"]] as const) dispenser.add(box(0.05, 0.05, 0.06, standard(color, 0.5), x, 0.76, 0.24, false));

  // 커피 메이커와 전자레인지
  const top = 0.86;
  const counter = cabinet(kit, 1.7, 0.8, 0.6, 3);
  counter.add(
    rounded(0.34, 0.5, 0.34, 0.03, kit.black, -0.5, top, 0),
    cylinder(0.09, 0.08, 0.14, kit.glass, -0.5, top + 0.08, 0.2, 16),
    rounded(0.68, 0.38, 0.42, 0.03, kit.white, 0.35, top, 0),
    box(0.44, 0.26, 0.01, kit.black, 0.27, top + 0.06, 0.212, false),
    box(0.1, 0.24, 0.01, kit.metal, 0.59, top + 0.07, 0.212, false),
  );

  const bin = (color: string) => {
    const paint = standard(color, 0.7);
    const mark = place(new THREE.TorusGeometry(0.08, 0.02, 6, 3), kit.white, 0, 0.5, 0.232, false);
    return group(rounded(0.46, 0.72, 0.44, 0.03, paint, 0, 0, 0), rounded(0.5, 0.1, 0.48, 0.03, paint, 0, 0.72, 0), mark);
  };

  // 과자 진열대: 앞으로 기울어진 칸 세 개
  const rack = new THREE.Group();
  for (const side of [-1, 1]) rack.add(box(0.05, 1.3, 0.5, kit.walnut, side * 0.62, 0, 0));
  ["#e4574f", "#f2a23a", "#4fae72"].forEach((color, row) => {
    const tray = group(box(1.2, 0.04, 0.42, kit.walnut, 0, 0, 0), box(1.2, 0.12, 0.03, kit.walnut, 0, 0, 0.21));
    for (let index = 0; index < 10; index += 1) {
      const pack = rounded(0.2, 0.1, 0.15, 0.03, standard(index % 3 ? color : "#f6cf4a", 0.6), -0.48 + (index % 5) * 0.24, 0.05, index < 5 ? -0.09 : 0.1);
      tray.add(pack);
    }
    tray.position.y = 0.25 + row * 0.42;
    tray.rotation.x = 0.3;
    rack.add(tray);
  });

  const rectTable = group(box(1.5, 0.06, 0.85, kit.walnut, 0, DESK_TOP - 0.06, 0), cylinder(0.05, 0.05, DESK_TOP - 0.06, kit.black, 0, 0, 0, 14), box(0.7, 0.04, 0.45, kit.black, 0, 0, 0));
  rectTable.add(put(buildPlant(0, 0, 1), 0.35, 0, 0, DESK_TOP, 0.32));
  rectTable.add(put(cafeChair(kit, CORAL), -1.05, 0, FACE_X), put(cafeChair(kit, TEAL), 1.05, 0.05, -FACE_X), put(cafeChair(kit, CORAL), -0.2, 0.72, Math.PI));

  const prints = [0, 1, 2].map((variant) => put(picture(kit, artPrintTexture(variant), variant === 1 ? 0.8 : 0.56, variant === 1 ? 1.05 : 0.75), 3.2 + variant * 0.98, back + 0.03, 0, 1.75));
  const clock = group(cylinder(0.27, 0.27, 0.05, kit.walnut, 0, 0, 0, 32).rotateX(Math.PI / 2));
  const face = place(new THREE.CircleGeometry(0.23, 32), textured(clockTexture(), 0.6), 0, 0.025, 0.055, false);
  clock.add(face);
  return group(
    put(vendingMachine("drink", kit.white), -4.15, back + 0.46),
    put(vendingMachine("snack", kit.black), -2.9, back + 0.46),
    put(dispenser, -1.95, back + 0.28),
    put(counter, -0.7, back + 0.34),
    put(wallShelf(kit, 1.3, ["plant", "mug", "mug", "plant"]), -0.7, back, 0, 1.75),
    put(bin("#5f9c78"), 0.65, back + 0.3),
    put(bin("#4a4f59"), 1.2, back + 0.3),
    put(rack, HALL.minX + 0.34, -4.2, FACE_X),
    put(clock, HALL.minX + 0.03, -4.2, FACE_X, 2.15),
    put(rectTable, 3, -5.1),
    ...prints,
  );
}

// --- 가운데 대화와 휴식 ---

function buildSeating(kit: Kit): THREE.Group {
  const talk = cafeTable(kit, 0.62, [[-FACE_X, TEAL], [Math.PI, CORAL], [FACE_X, TEAL], [0, CORAL]]);
  // 이야기하는 두 사람 앞의 커피
  for (const [x, z] of [[-0.32, 0], [0, -0.32], [0.25, 0.22]]) talk.add(put(coffeeCup(kit), x, z, 0, DESK_TOP));
  const middle = cafeTable(kit, 0.6, [[-2.3, CORAL], [-0.75, YELLOW], [0.8, TEAL], [2.35, YELLOW]]);
  middle.add(put(buildPlant(0, 0, 1), 0, 0, 0, DESK_TOP, 0.32));
  const upper = cafeTable(kit, 0.62, [[-2.3, CORAL], [-0.75, CORAL], [0.8, TEAL], [2.35, TEAL]]);

  const rug = group(
    place(new THREE.CircleGeometry(1.85, 64).rotateX(-Math.PI / 2), standard("#8a72ae", 1), 0, 0.008, 0, false),
    place(new THREE.CircleGeometry(1.68, 64).rotateX(-Math.PI / 2), textured(fabricTexture("#a893c9", "#b5a2d3", "#9a84bd", 4, 4), 1), 0, 0.012, 0, false),
  );
  const low = group(rounded(1.05, 0.06, 0.6, 0.02, kit.walnut, 0, 0.34, 0), box(0.85, 0.03, 0.45, kit.walnut, 0, 0.14, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) low.add(box(0.05, 0.34, 0.05, kit.walnut, x * 0.45, 0, z * 0.23));
  low.add(box(0.3, 0.04, 0.22, standard("#7fa8c9", 0.8), -0.2, 0.4, 0), box(0.26, 0.03, 0.2, kit.paper, -0.18, 0.44, 0.01), put(coffeeCup(kit), 0.3, 0.05, 0, 0.4));
  const lampShade = new THREE.MeshStandardMaterial({ color: "#fff0d0", emissive: "#ffcf87", emissiveIntensity: 0.8 });
  const lamp = group(cylinder(0.3, 0.3, 0.05, kit.walnut, 0, 0.5, 0, 28), cylinder(0.04, 0.05, 0.5, kit.walnut, 0, 0, 0, 12), cylinder(0.16, 0.2, 0.03, kit.walnut, 0, 0, 0, 20), cylinder(0.07, 0.09, 0.2, kit.white, 0, 0.55, 0, 16), cylinder(0.14, 0.2, 0.26, lampShade, 0, 0.78, 0, 24));
  return group(
    put(talk, 3.65, 3.75),
    put(middle, -0.75, 2.35, 0.2),
    put(upper, -1.15, -1.7, 0.1),
    put(rug, 2.1, -1.35),
    put(low, 2.1, -1.35),
    put(sofa(2, [YELLOW, "#e8937f"]), 2.1, -2.85),
    put(sofa(1, [TEAL]), 0.55, -1.35, FACE_X),
    put(sofa(1, []), 3.65, -0.95, -FACE_X - 0.15),
    put(lamp, 0.8, -2.75),
  );
}

// --- 게임 존 ---

function beanbag(color: string): THREE.Group {
  const fabric = standard(color, 0.95);
  return group(
    place(new THREE.SphereGeometry(0.55, 28, 18).scale(1, 0.52, 1), fabric, 0, 0.27, 0),
    place(new THREE.SphereGeometry(0.4, 24, 16).scale(1.05, 0.85, 0.7), fabric, 0, 0.46, -0.28),
  );
}

function buildGameZone(kit: Kit): THREE.Group {
  const { minX, minZ } = GAME_ZONE;
  const purple = standard("#5b3fa8", 0.5);
  // 오락기: 옆판, 화면, 조작판, 위 간판
  const arcade = group(box(0.8, 0.85, 0.7, kit.black, 0, 0, 0), box(0.8, 0.95, 0.4, kit.black, 0, 0.85, -0.15), box(0.8, 0.24, 0.62, purple, 0, 1.6, -0.02));
  for (const side of [-1, 1]) arcade.add(box(0.05, 1.86, 0.74, purple, side * 0.42, 0, -0.02), box(0.055, 0.3, 0.5, standard("#ef7f3a", 0.5), side * 0.42, 0.3, 0));
  const screen = plane(0.68, 0.5, new THREE.MeshBasicMaterial({ map: gameTexture("arcade"), toneMapped: false }), 0, 1.28, 0.1);
  screen.rotation.x = -0.18;
  const panel = box(0.78, 0.05, 0.36, purple, 0, 0.88, 0.2);
  panel.rotation.x = 0.2;
  const marquee = plane(0.72, 0.18, new THREE.MeshBasicMaterial({ color: "#ffd166", toneMapped: false }), 0, 1.72, 0.3);
  arcade.add(screen, panel, marquee, cylinder(0.012, 0.012, 0.12, kit.metal, -0.2, 0.92, 0.2, 8), place(new THREE.SphereGeometry(0.035, 12, 10), standard("#e4574f", 0.4), -0.2, 1.06, 0.2));
  ["#4fe08a", "#ffd166", "#4fc3f7"].forEach((color, index) => arcade.add(cylinder(0.03, 0.03, 0.03, standard(color, 0.4), 0.05 + index * 0.1, 0.91, 0.2, 12)));

  const tv = group(rounded(1.45, 0.85, 0.05, 0.02, kit.black, 0, 0, 0), plane(1.37, 0.77, new THREE.MeshBasicMaterial({ map: gameTexture("tv"), toneMapped: false }), 0, 0.425, 0.03));
  const stand = group(box(1.5, 0.05, 0.4, kit.walnut, 0, 0.4, 0), box(1.5, 0.05, 0.4, kit.walnut, 0, 0.05, 0), box(0.05, 0.4, 0.4, kit.walnut, -0.72, 0, 0), box(0.05, 0.4, 0.4, kit.walnut, 0.72, 0, 0), box(0.05, 0.4, 0.38, kit.walnut, 0, 0, 0));
  stand.add(rounded(0.36, 0.08, 0.26, 0.02, kit.black, -0.35, 0.45, 0), rounded(0.3, 0.06, 0.24, 0.02, kit.black, 0.35, 0.1, 0));

  // 보드게임 책장
  const shelf = group(box(0.9, 0.95, 0.02, kit.darkWood, 0, 0, -0.17));
  for (const y of [0, 0.31, 0.62, 0.93]) shelf.add(box(0.94, 0.04, 0.36, kit.wood, 0, y, 0));
  for (const x of [-0.46, 0, 0.46]) shelf.add(box(0.04, 0.95, 0.36, kit.wood, x, 0, 0));
  ["#e4574f", "#3f86dd", "#f2a23a", "#4fae72", "#8a5fd0", "#f6cf4a"].forEach((color, index) => {
    const x = index % 2 ? 0.23 : -0.23;
    const y = 0.04 + Math.floor(index / 2) * 0.31;
    shelf.add(box(0.34, 0.08, 0.26, standard(color, 0.7), x, y, 0.02), box(0.3, 0.07, 0.24, standard(BOARD_COLORS[index], 0.7), x, y + 0.08, 0.02));
  });
  shelf.add(box(0.36, 0.08, 0.28, standard("#4fae72", 0.7), -0.2, 0.97, 0), box(0.32, 0.07, 0.26, standard("#e4574f", 0.7), -0.2, 1.05, 0));

  const rug = group(floorPlane(3, 2.3, standard("#b7a59a", 1), 0, 0, 0.006), floorPlane(2.8, 2.1, textured(fabricTexture("#cdbdb2", "#dccfc6", "#b9a79c", 3, 2), 1), 0, 0, 0.01));
  const basket = group(cylinder(0.26, 0.2, 0.3, standard("#b98a58", 0.95), 0, 0, 0, 20));
  ["#4fae72", "#e4574f", "#3f86dd", "#f6cf4a"].forEach((color, index) => basket.add(place(new THREE.SphereGeometry(0.1, 14, 10), standard(color, 0.6), Math.sin(index * 1.6) * 0.1, 0.32, Math.cos(index * 1.6) * 0.1)));
  const pad = rounded(0.24, 0.05, 0.15, 0.02, kit.black, 0.35, 0, 8.45);
  pad.rotation.y = 0.5;
  return group(
    put(arcade, minX + 0.5, 6.05, FACE_X),
    put(picture(kit, posterTexture(), 0.6, 0.8), minX + 0.14, 7.35, FACE_X, 1.05),
    put(basket, minX + 0.45, 7.15),
    put(buildPlant(0, 0, 1), minX + 0.5, 8.3, 0, 0, 0.95),
    put(tv, -1.35, minZ + 0.15, 0, 0.62),
    put(stand, -1.35, minZ + 0.34),
    put(shelf, 0.42, minZ + 0.32),
    put(rug, -1.35, 6.95),
    put(beanbag("#7d5bb5"), -2.75, 8.05, 2.5),
    put(beanbag("#5f9ca6"), -1.45, 7.42, Math.PI - 0.55),
    put(beanbag(YELLOW), 0.2, 7.05, -2.3),
    pad,
  );
}

const BOARD_COLORS = ["#f6cf4a", "#ef7fa5", "#4fae72", "#e4574f", "#f2a23a", "#3f86dd"];

// --- 우편 코너 ---

function pigeonholes(kit: Kit, width: number, columns: number): THREE.Group {
  const height = 1.2;
  const rows = 4;
  const cardboard = standard("#c89a5a", 0.9);
  const item = group(box(width, height, 0.02, kit.darkWood, 0, 0, -0.19));
  for (let row = 0; row <= rows; row += 1) item.add(box(width + 0.04, 0.04, 0.4, kit.wood, 0, (height * row) / rows, 0));
  for (let column = 0; column <= columns; column += 1) item.add(box(0.04, height, 0.4, kit.wood, -width / 2 + (width * column) / columns, 0, 0));
  for (let index = 0; index < rows * columns; index += 1) {
    if (index % 4 === 3) continue;
    const x = -width / 2 + (width * ((index % columns) + 0.5)) / columns;
    const y = (height * Math.floor(index / columns)) / rows + 0.04;
    item.add(box(width / columns - 0.12, 0.05 + (index % 3) * 0.035, 0.28, index % 5 ? kit.paper : cardboard, x, y, 0.03));
  }
  item.add(box(width * 0.42, 0.24, 0.32, cardboard, -width * 0.24, height + 0.04, 0), box(width * 0.34, 0.18, 0.28, cardboard, width * 0.22, height + 0.04, 0));
  return item;
}

function buildMailCorner(kit: Kit): THREE.Group {
  const { minX, minZ } = MAIL_ZONE;
  const red = standard("#d23a2e", 0.45);
  // 윗면이 둥근 빨간 우체통
  const arch = place(new THREE.CylinderGeometry(0.27, 0.27, 0.46, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), red, 0, 1.05, 0);
  arch.rotation.x = -Math.PI / 2;
  const mailbox = group(box(0.46, 0.8, 0.54, red, 0, 0.25, 0), arch, box(0.32, 0.25, 0.38, red, 0, 0, 0), box(0.28, 0.04, 0.02, kit.black, 0, 1.02, 0.275, false), box(0.26, 0.18, 0.02, kit.white, 0, 0.7, 0.275, false));

  const desk = group(box(1.7, 0.06, 0.75, kit.wood, 0, DESK_TOP - 0.06, 0), box(1.6, DESK_TOP - 0.06, 0.05, kit.walnut, 0, 0, 0.32), box(0.05, DESK_TOP - 0.06, 0.66, kit.walnut, -0.78, 0, 0), box(0.45, DESK_TOP - 0.06, 0.66, kit.walnut, 0.58, 0, 0));
  [[-0.45, 0.05, 0.2], [-0.2, -0.08, -0.35], [-0.62, -0.12, 0.6], [0, 0.12, 0.1]].forEach(([x, z, turn], index) => {
    const letter = box(0.26, 0.012, 0.17, kit.paper, x, DESK_TOP + index * 0.004, z);
    letter.rotation.y = turn;
    desk.add(letter);
  });
  desk.add(box(0.36, 0.1, 0.26, standard("#8a929c", 0.6), 0.5, DESK_TOP, 0), box(0.28, 0.16, 0.1, kit.paper, 0.5, DESK_TOP + 0.04, 0));

  const trays = cabinet(kit, 1.1, 0.66, 0.5, 2);
  for (const x of [-0.26, 0.26]) for (let row = 0; row < 3; row += 1) trays.add(box(0.42, 0.025, 0.34, kit.black, x, 0.74 + row * 0.1, 0), box(0.36, 0.04, 0.28, kit.paper, x, 0.765 + row * 0.1, 0));

  const board = group(box(0.8, 0.52, 0.04, kit.wood, 0, -0.26, 0), box(0.72, 0.44, 0.01, standard("#c99762", 0.95), 0, -0.22, 0.02, false));
  for (const [x, y] of [[-0.2, -0.05], [0.02, 0.02], [0.2, -0.08]]) board.add(box(0.15, 0.2, 0.01, kit.paper, x, y - 0.06, 0.032, false));
  return group(
    put(mailbox, LANDMARKS.mailbox.x, LANDMARKS.mailbox.z, 0.5),
    put(pigeonholes(kit, 1.5, 3), minX + 0.34, -2.75, FACE_X),
    put(pigeonholes(kit, 1.6, 4), 6.35, minZ + 0.34),
    put(trays, 8.1, minZ + 0.4),
    put(board, 8.1, minZ + 0.13, 0, 1.28),
    put(desk, 7.35, -1.55),
  );
}

export function buildLounge(): THREE.Group {
  const kit: Kit = {
    ...createMaterials(),
    wall: standard("#f3e7d6", 0.9),
    walnut: standard("#9a663f", 0.6),
    panel: standard("#86583a", 0.65),
    glass: new THREE.MeshStandardMaterial({ color: "#dcecf2", roughness: 0.1, transparent: true, opacity: 0.24, depthWrite: false }),
    paper: standard("#fbf8f0", 0.9),
  };
  const plants: [number, number, number][] = [
    [-5.75, -5.75, 1.45],
    [-5.75, 5.75, 1.25],
    [-5.9, 4.2, 1.05],
    [5.7, -5.7, 1.35],
    [1.65, 5.75, 1.15],
    [3.95, -2.7, 1.1],
  ];
  return group(
    buildShell(kit),
    buildCoffeeBar(kit),
    buildPantry(kit),
    buildSeating(kit),
    buildGameZone(kit),
    buildMailCorner(kit),
    put(picture(kit, artPrintTexture(1), 0.7, 0.95), HALL.minX + 0.03, 4.6, FACE_X, 1.75),
    ...plants.map(([x, z, scale]) => buildPlant(x, z, scale)),
  );
}
