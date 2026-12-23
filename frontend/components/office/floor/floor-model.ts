import * as THREE from "three";
import type { OfficeRole, OfficeRoleId } from "@/lib/office-roles";
import {
  box,
  buildBookshelf,
  buildChair,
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
import { fabricTexture, floorTexture, tileTexture } from "@/components/admin/office/office-textures";
import { BAY, CORRIDOR, FLOOR_ROOMS, LOWER, UPPER } from "@/components/office/floor/floor-layout";
import { artTexture, haloTexture, roomLabelTexture } from "@/components/office/floor/floor-textures";
import type { ArtKind } from "@/components/office/floor/floor-textures";

const WALL = 0.16;
const HALF_WALL = 0.95; // 복도에서 잰 위쪽 룸 앞벽 높이
const GLASS_TOP = 1.65;

type Kit = Materials & { wall: THREE.Material; trim: THREE.Material; glass: THREE.Material; rack: THREE.Material };

// 룸에 마우스를 올리면 밝아지는 테두리와 바닥
export type RoomGlow = { edges: THREE.MeshBasicMaterial; floor: THREE.MeshBasicMaterial };
export type FloorModel = {
  root: THREE.Group;
  chairs: Map<OfficeRoleId, THREE.Group>;
  glows: Map<OfficeRoleId, RoomGlow>;
  hitAreas: Map<OfficeRoleId, THREE.Mesh>;
  // time에 따라 DB 실린더와 케이블의 네온이 천천히 밝아졌다 어두워진다.
  pulse: (time: number) => void;
};

function put(item: THREE.Group, x: number, z: number, turn = 0, y = 0, scale = 1): THREE.Group {
  item.position.set(x, y, z);
  item.rotation.y = turn;
  item.scale.setScalar(scale);
  return item;
}

function screen(kind: ArtKind): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: artTexture(kind), toneMapped: false });
}

// --- 벽 ---

// 뒤에서 앞으로 갈수록 낮아지는 옆벽. 앞쪽 룸 안을 가리지 않는다.
function slopedWall(kit: Kit, x: number, back: number, front: number, backHeight: number, frontHeight: number): THREE.Group {
  const shape = new THREE.Shape([
    new THREE.Vector2(-front, 0),
    new THREE.Vector2(-back, 0),
    new THREE.Vector2(-back, backHeight),
    new THREE.Vector2(-front, frontHeight),
  ]);
  const body = place(new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false }), kit.wall, x - WALL / 2, 0, 0);
  body.rotation.y = Math.PI / 2;
  const length = Math.hypot(front - back, backHeight - frontHeight);
  const cap = box(WALL + 0.08, 0.07, length + 0.06, kit.trim, 0, 0, 0);
  cap.position.set(x, (backHeight + frontHeight) / 2 + 0.02, (back + front) / 2);
  cap.rotation.x = Math.atan2(backHeight - frontHeight, front - back);
  return group(body, cap);
}

// 두 점을 잇는 벽
function wallBetween(kit: Kit, x1: number, z1: number, x2: number, z2: number, height: number): THREE.Group {
  const length = Math.hypot(x2 - x1, z2 - z1);
  const wall = group(box(length + 0.02, height, WALL, kit.wall, 0, 0, 0), box(length + 0.1, 0.06, WALL + 0.08, kit.cream, 0, height, 0));
  wall.add(box(length, 0.1, 0.03, kit.trim, 0, 0, WALL / 2 + 0.01));
  return put(wall, (x1 + x2) / 2, (z1 + z2) / 2, -Math.atan2(z2 - z1, x2 - x1));
}

function wallArt(kit: Kit, kind: ArtKind, w: number, h: number, frame: THREE.Material | null): THREE.Group {
  const art = group(plane(w, h, textured(artTexture(kind), 0.7), 0, 0, 0.035));
  art.add(box(w + (frame ? 0.1 : 0), h + (frame ? 0.1 : 0), 0.05, frame ?? kit.white, 0, -(h + (frame ? 0.1 : 0)) / 2, 0));
  return art;
}

// 벽에 쓰인 룸 이름. 기울어 보이지 않게 늘 정면을 본다.
function label(role: OfficeRole, chip: boolean, width: number): THREE.Sprite {
  const material = new THREE.SpriteMaterial({ map: roomLabelTexture(role.room, role.shortName, chip), depthTest: false, depthWrite: false, toneMapped: false });
  const sign = new THREE.Sprite(material);
  sign.scale.set(width, width * 0.4, 1);
  return sign;
}

// 회색 틀의 유리문
function glassDoor(kit: Kit): THREE.Group {
  const steel = standard("#6d7382", 0.5, 0.3);
  const door = group(box(1.3, 0.1, 0.12, steel, 0, 2.18, 0), box(1.3, 0.07, 0.12, steel, 0, 1.68, 0), box(1.3, 0.05, 0.1, steel, 0, 0, 0));
  for (const side of [-1, 1]) door.add(box(0.1, 2.2, 0.12, steel, side * 0.62, 0, 0));
  door.add(plane(1.16, 2.1, new THREE.MeshStandardMaterial({ color: "#d3e0e6", roughness: 0.2 }), 0, 1.1, 0.02));
  return door.add(box(0.03, 0.26, 0.05, kit.metal, 0.46, 0.9, 0.08));
}

// --- 가구 ---

// 다리 네 개짜리 책상. 앞이 +z(사람이 앉는 쪽)이다.
function desk(kit: Kit, w: number, d: number, top: THREE.Material): THREE.Group {
  const item = group(box(w, 0.06, d, top, 0, DESK_TOP - 0.06, 0));
  for (const x of [-1, 1]) {
    item.add(box(0.07, DESK_TOP - 0.06, 0.07, kit.black, x * (w / 2 - 0.12), 0, 0), box(0.09, 0.05, d * 0.85, kit.black, x * (w / 2 - 0.12), 0, 0));
  }
  return item.add(box(w - 0.3, 0.3, 0.03, top, 0, DESK_TOP - 0.36, -d / 2 + 0.06));
}

function monitor(kit: Kit, kind: ArtKind, w = 0.86, h = 0.52): THREE.Group {
  return group(
    rounded(0.3, 0.02, 0.2, 0.008, kit.black, 0, 0, 0),
    box(0.06, 0.18, 0.03, kit.black, 0, 0, -0.03),
    rounded(w, h, 0.04, 0.015, kit.black, 0, 0.13, 0),
    plane(w - 0.05, h - 0.05, screen(kind), 0, 0.13 + h / 2, 0.023),
  );
}

function keyboard(kit: Kit): THREE.Group {
  return group(rounded(0.5, 0.02, 0.17, 0.008, kit.black, 0, 0, 0), rounded(0.07, 0.025, 0.11, 0.01, kit.black, 0.4, 0, 0));
}

const onDesk = (item: THREE.Group, x: number, z: number, turn = 0) => put(item, x, z, turn, DESK_TOP);

const BOOK_COLORS = ["#b4473d", "#3f7d67", "#d9a441", "#35588f", "#e8e3d5", "#6b4a8a", "#c56a3a"];

function books(count: number): THREE.Group {
  const row = new THREE.Group();
  for (let index = 0; index < count; index += 1) {
    row.add(box(0.05, 0.2 + ((index * 5) % 4) * 0.02, 0.16, standard(BOOK_COLORS[(index * 3) % BOOK_COLORS.length], 0.8), index * 0.056, 0, 0));
  }
  return row;
}

// 벽 선반. 책 몇 권과 작은 화분을 올린다.
function wallShelf(kit: Kit, width: number, count: number): THREE.Group {
  return group(box(width, 0.05, 0.26, kit.wood, 0, 0, 0.13), put(books(count), -width / 2 + 0.1, 0.13, 0, 0.05), put(buildPlant(0, 0, 0.32), width / 2 - 0.2, 0.13, 0, 0.05, 0.32));
}

// 서버 랙. 초록·주황 불빛이 앞면에 있다.
function serverRack(kit: Kit, height: number): THREE.Group {
  const rack = group(rounded(0.78, height, 0.72, 0.03, kit.rack, 0, 0, 0));
  const slot = standard("#454b5c", 0.5, 0.2);
  const lamps = ["#4fe08a", "#4fc3f7", "#ffd166"].map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const rows = Math.floor((height - 0.2) / 0.16);
  for (let row = 0; row < rows; row += 1) {
    const y = 0.12 + row * 0.16;
    rack.add(box(0.64, 0.11, 0.02, slot, 0, y, 0.36, false));
    for (let lamp = 0; lamp < 3; lamp += 1) rack.add(box(0.035, 0.03, 0.01, lamps[(row + lamp) % 3], 0.12 + lamp * 0.07, y + 0.04, 0.375, false));
  }
  return rack;
}

function planter(kit: Kit): THREE.Group {
  const item = group(rounded(1.5, 0.26, 0.36, 0.03, kit.white, 0, 0, 0));
  for (const x of [-0.48, 0, 0.48]) item.add(put(buildPlant(0, 0, 0.55), x, 0, x * 3, 0.06, 0.5));
  return item;
}

// --- 룸 ---

type RoomBuild = { items: THREE.Object3D[]; pulse?: (time: number) => void };

function buildArchitect(kit: Kit): RoomBuild {
  const wall = UPPER.back + WALL / 2;
  const table = desk(kit, 2.9, 0.8, kit.wood);
  table.add(onDesk(monitor(kit, "blueprint", 1.05, 0.6), 0.62, -0.16, -0.08), onDesk(monitor(kit, "plan", 0.95, 0.6), -0.42, -0.12, 0.2), onDesk(keyboard(kit), 0.1, 0.24));
  table.add(put(books(3), 1.2, -0.2, 0.3, DESK_TOP, 0.8));
  const side = desk(kit, 1.9, 0.75, kit.wood);
  side.add(onDesk(monitor(kit, "blueprint", 0.85, 0.58), 0.15, -0.14, -0.35), box(0.44, 0.012, 0.32, kit.white, -0.55, DESK_TOP, 0.05));
  // 제도판: 앞으로 기울어진 판 위의 도면, 그리고 스탠드
  const board = group(box(1.75, 0.05, 1.15, kit.wood, 0, 0, 0), box(1.35, 0.01, 0.9, kit.white, 0, 0.05, 0));
  const sheet = plane(1.3, 0.86, textured(artTexture("blueprint"), 0.8), 0, 0.066, 0);
  sheet.rotation.x = -Math.PI / 2;
  board.add(sheet, box(1.5, 0.02, 0.05, kit.metal, 0, 0.06, 0.4));
  board.position.y = 0.82;
  board.rotation.x = 0.3;
  const drafting = group(board, box(0.7, 0.3, 0.5, kit.wood, 0, 0.2, 0));
  for (const x of [-0.7, 0.7]) for (const z of [-0.4, 0.4]) drafting.add(box(0.07, z < 0 ? 0.9 : 0.66, 0.07, kit.wood, x, 0, z));
  const arm = box(0.03, 0.6, 0.03, kit.black, 0.72, 0.95, -0.3);
  arm.rotation.z = 0.5;
  drafting.add(arm, cylinder(0.05, 0.13, 0.14, kit.black, 0.5, 1.4, -0.28));
  return {
    items: [
      put(wallArt(kit, "plan", 0.95, 0.72, kit.wood), -7.75, wall, 0, 1.75),
      put(wallShelf(kit, 1.7, 9), -5.95, wall, 0, 1.42),
      put(buildBookshelf(kit), -3.95, wall + 0.24, 0, 0, 1.08),
      put(table, -6.45, -5.95),
      put(side, -8.35, -4.85, Math.PI / 2 - 0.12),
      put(drafting, -4.35, -4.4, -0.22),
      put(buildPlant(0, 0, 1), -8.6, -6.15, 0, 0, 0.95),
      put(buildPlant(0, 0, 1), -8.45, -2.95, 1, 0, 0.9),
      put(group(box(0.62, 0.24, 0.42, kit.white, 0, 0, 0), box(0.56, 0.05, 0.38, standard("#7fa8c9"), 0.02, 0.24, 0)), -3.75, -2.9, 0.15),
    ],
  };
}

function buildDev1(kit: Kit): RoomBuild {
  const main = desk(kit, 2.7, 0.85, kit.wood);
  main.add(onDesk(monitor(kit, "code", 0.95, 0.62), -0.55, -0.16, 0.22), onDesk(monitor(kit, "code", 0.7, 0.98), 0.4, -0.2, 0.02), onDesk(keyboard(kit), -0.15, 0.24));
  main.add(rounded(0.55, 0.34, 0.4, 0.03, kit.rack, 1.02, DESK_TOP, -0.15), box(0.4, 0.02, 0.26, kit.black, -1, DESK_TOP, 0.18));
  const left = desk(kit, 1.5, 0.75, kit.wood);
  left.add(onDesk(monitor(kit, "code"), 0, -0.14), onDesk(keyboard(kit), 0, 0.2));
  const right = desk(kit, 1.4, 0.75, kit.wood);
  right.add(onDesk(monitor(kit, "code"), 0, -0.14), onDesk(keyboard(kit), 0, 0.2), box(0.3, 0.03, 0.22, standard("#5f9c8c"), 0.5, DESK_TOP, 0.05));
  const bay = Math.atan2(BAY.z - UPPER.back, BAY.x); // 꺾인 벽의 기울기
  return {
    items: [
      put(wallArt(kit, "whiteboard", 1.75, 1.05, kit.metal), BAY.x / 2 + 0.05, (UPPER.back + BAY.z) / 2 + 0.12, bay, 1.72),
      put(main, -1, -5.65, 0.25),
      put(left, -2.55, -3.75, Math.PI / 2),
      put(buildChair(kit, "#3b4a78", false), -1.8, -3.65, -Math.PI / 2 - 0.2),
      put(right, 2.55, -3.35, -Math.PI / 2),
      put(buildChair(kit, "#3b4a78", false), 1.8, -3.35, Math.PI / 2 + 0.2),
      put(serverRack(kit, 1.55), 0.98, -6.3, -0.45),
      put(serverRack(kit, 1.55), 1.75, -5.75, -0.45),
      put(serverRack(kit, 1.55), 2.45, -5.1, -0.45),
      put(buildPlant(0, 0, 1), -2.7, -2.75, 0, 0, 0.6),
    ],
  };
}

function buildDev2(kit: Kit): RoomBuild {
  const wall = UPPER.back + WALL / 2;
  const main = desk(kit, 2.9, 0.8, kit.wood);
  main.add(onDesk(monitor(kit, "code", 0.98, 0.58), -0.2, -0.14, 0.06), onDesk(monitor(kit, "code", 0.98, 0.58), 0.84, -0.14, -0.1), onDesk(keyboard(kit), 0.2, 0.22));
  main.add(put(buildPlant(0, 0, 0.4), -1.15, -0.1, 0, DESK_TOP, 0.42));
  const side = desk(kit, 2.3, 0.8, kit.wood);
  side.add(onDesk(monitor(kit, "analytics", 0.85, 0.55), -0.5, -0.12, 0.25), onDesk(monitor(kit, "code", 0.85, 0.55), 0.42, -0.12, -0.05), onDesk(keyboard(kit), 0, 0.24), box(0.3, 0.02, 0.4, kit.white, -0.95, DESK_TOP, 0.1));
  return {
    items: [
      put(wallArt(kit, "bars", 1.45, 0.78, kit.metal), 4.25, wall, 0, 1.68),
      put(wallArt(kit, "network", 1.2, 0.72, null), 5.85, wall, 0, 1.68),
      put(group(box(1.75, 1, 0.06, kit.black, 0, -0.5, 0), plane(1.67, 0.92, screen("analytics"), 0, 0, 0.035)), 7.75, wall + 0.03, 0, 1.55),
      put(main, 5, -5.95),
      put(side, 7.95, -4.7, -Math.PI / 2 + 0.35),
      put(buildChair(kit, "#2b2e34", false), 7.1, -4.35, Math.PI / 2 + 0.35),
      put(serverRack(kit, 1.6), 8.45, -2.95, -0.1, 0, 0.95),
      put(buildPlant(0, 0, 1), 3.75, -2.8, 0, 0, 0.65),
    ],
  };
}

function buildPublisher(kit: Kit): RoomBuild {
  const wall = LOWER.back + WALL / 2;
  const easel = group(box(1.45, 0.05, 0.1, kit.wood, 0, 0.7, 0.16));
  for (const side of [-1, 1]) {
    const leg = box(0.06, 1.75, 0.06, kit.wood, side * 0.42, 0, 0);
    leg.rotation.z = side * 0.12;
    easel.add(leg);
  }
  const support = box(0.06, 1.5, 0.06, kit.wood, 0, 0, -0.35);
  support.rotation.x = 0.2;
  const canvas = group(box(1.5, 0.98, 0.05, kit.white, 0, 0, 0), plane(1.46, 0.94, textured(artTexture("shapes"), 0.8), 0, 0.49, 0.03));
  canvas.position.set(0, 0.77, 0.22);
  canvas.rotation.x = -0.12;
  easel.add(support, canvas);

  const table = desk(kit, 3.1, 0.95, kit.white);
  table.add(onDesk(monitor(kit, "ui", 1.15, 0.66), -0.42, -0.2, 0.08), onDesk(monitor(kit, "ui", 1.1, 0.66), 0.82, -0.2, -0.1), onDesk(keyboard(kit), 0.05, 0.25));
  // 태블릿: 비스듬히 세워 둔다
  const tablet = group(rounded(0.62, 0.42, 0.025, 0.01, kit.black, 0, 0, 0), plane(0.56, 0.36, screen("palette"), 0, 0.21, 0.015));
  tablet.position.set(-1.2, DESK_TOP + 0.02, 0.2);
  tablet.rotation.set(-0.7, 0.3, 0, "YXZ");
  table.add(tablet, box(0.3, 0.03, 0.22, standard("#f7c948"), 1.2, DESK_TOP, 0.25), put(buildPlant(0, 0, 0.3), 1.4, -0.25, 0, DESK_TOP, 0.32));
  const drawers = group(box(0.55, 0.56, 0.6, kit.white, 0, 0, 0));
  for (const y of [0.12, 0.3, 0.48]) drawers.add(box(0.2, 0.025, 0.02, kit.metal, 0, y, 0.31, false));
  table.add(put(drawers, 1.05, 0.08));

  // 색 견본 상자 6개
  const swatches = new THREE.Group();
  ["#ef7f8c", "#f6a04d", "#f7c948", "#3fb59a", "#5b8def", "#9a72e0"].forEach((color, index) =>
    swatches.add(rounded(0.52, 0.46, 0.22, 0.05, standard(color, 0.6), (index % 2) * 0.62 - 0.31, 1.18 - Math.floor(index / 2) * 0.54, 0.14)),
  );
  const samples = group(box(1.6, 0.05, 0.7, kit.white, 0, 0.36, 0));
  for (const x of [-0.7, 0.7]) samples.add(box(0.06, 0.36, 0.6, kit.white, x, 0, 0));
  ["#5b8def", "#ef6f7f", "#f7c948", "#3fb59a"].forEach((color, index) => {
    const card = box(0.3, 0.012, 0.2, standard(color, 0.7), -0.1 + index * 0.2, 0.41 + index * 0.004, 0.05);
    card.rotation.y = 0.5 - index * 0.25;
    samples.add(card);
  });
  const poster = (kind: ArtKind, z: number, y: number) => put(wallArt(kit, kind, 0.85, 0.72, kit.wood), LOWER.left + WALL / 2 + 0.03, z, Math.PI / 2, y);
  return {
    items: [
      put(wallArt(kit, "corkboard", 2.35, 1.05, kit.wood), -6.75, wall, 0, 1.18),
      put(glassDoor(kit), -4.5, wall + 0.04),
      put(wallShelf(kit, 1.15, 5), -2.9, wall, 0, 1.45),
      put(wallShelf(kit, 1.15, 7), -2.9, wall, 0, 0.98),
      put(swatches, -1.25, wall, 0, 0.12),
      poster("ui", 0.2, 1.05),
      poster("shapes", 1.4, 0.8),
      put(easel, -7.75, 0.75, 0.22),
      put(table, -3.05, 1.35),
      put(samples, -6.4, 3.15, 0.12),
      put(buildPlant(0, 0, 1), -8.65, 3.1, 0, 0, 0.95),
      put(buildPlant(0, 0, 1), -0.65, 3.1, 1, 0, 0.8),
    ],
  };
}

// 발광 고리를 두른 데이터베이스 실린더
function databaseCylinder(kit: Kit, color: string, rim: THREE.MeshBasicMaterial, body: THREE.MeshStandardMaterial, halo: THREE.SpriteMaterial): THREE.Group {
  const radius = 0.56;
  const item = group(cylinder(radius + 0.06, radius + 0.1, 0.12, kit.rack, 0, 0, 0, 40));
  for (let tier = 0; tier < 4; tier += 1) {
    const y = 0.14 + tier * 0.38;
    item.add(cylinder(radius, radius, 0.33, body, 0, y, 0, 40));
    item.add(place(new THREE.TorusGeometry(radius + 0.005, 0.022, 8, 48).rotateX(Math.PI / 2), rim, 0, y + 0.345, 0, false));
  }
  item.add(cylinder(radius - 0.05, radius - 0.05, 0.02, standard(color, 0.35), 0, 1.63, 0, 40));
  const glow = new THREE.Sprite(halo);
  glow.position.set(0, 0.85, -0.1);
  glow.scale.set(2.5, 3, 1);
  return item.add(glow);
}

function buildDba(kit: Kit): RoomBuild {
  const wall = LOWER.back + WALL / 2;
  const halo = haloTexture();
  const cylinders = [
    { color: "#3f86dd", light: "#a9d4ff", x: 0.95 },
    { color: "#2fa283", light: "#a6f5dc", x: 2.3 },
    { color: "#8259dd", light: "#dcc6ff", x: 3.65 },
  ].map(({ color, light, x }) => {
    const rim = new THREE.MeshBasicMaterial({ color: light, toneMapped: false });
    const body = new THREE.MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.3 });
    const glow = new THREE.SpriteMaterial({ map: halo, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    return { rim, body, glow, light: new THREE.Color(light), item: put(databaseCylinder(kit, color, rim, body, glow), x, wall + 0.72) };
  });

  // 바닥을 지나 책상과 랙으로 이어지는 케이블
  const cable = new THREE.MeshBasicMaterial({ color: "#58c7f0", transparent: true, toneMapped: false });
  const wire = (x1: number, z1: number, x2: number, z2: number) =>
    box(Math.abs(x2 - x1) + 0.045, 0.02, Math.abs(z2 - z1) + 0.045, cable, (x1 + x2) / 2, 0.012, (z1 + z2) / 2, false);
  const wires = [wire(0.95, 0.5, 0.95, 0.85), wire(2.3, 0.5, 2.3, 0.85), wire(3.65, 0.5, 3.65, 0.85), wire(0.95, 0.85, 4.3, 0.85), wire(4.3, 0.85, 4.3, 1.4)];
  wires.push(wire(7, 0.2, 7, 0.7), wire(7, 0.7, 8.5, 0.7), wire(8.5, 0.2, 8.5, 0.7));

  const table = desk(kit, 3, 0.9, kit.wood);
  table.add(onDesk(monitor(kit, "tables", 1.15, 0.66), -0.58, -0.18, 0.1), onDesk(monitor(kit, "schema", 1.15, 0.66), 0.62, -0.18, -0.1), onDesk(keyboard(kit), 0, 0.25));

  // 녹색 화면의 콘솔 단말기
  const pale = standard("#c9ced6", 0.5);
  const keys = box(0.86, 0.06, 0.42, standard("#aab1bc", 0.5), 0, 0.78, 0.42);
  keys.rotation.x = 0.25;
  const monitorTilt = plane(0.66, 0.46, screen("terminal"), 0, 1.16, 0.262);
  monitorTilt.rotation.x = -0.12;
  const station = group(rounded(0.95, 1.5, 0.5, 0.04, pale, 0, 0, 0), rounded(0.95, 0.8, 0.95, 0.04, pale, 0, 0, 0.18), keys, box(0.74, 0.54, 0.02, kit.black, 0, 0.89, 0.25), monitorTilt);

  return {
    items: [
      ...cylinders.map(({ item }) => item),
      ...wires,
      put(glassDoor(kit), 5.35, wall + 0.04),
      ...[6.8, 7.75, 8.7].map((x) => put(serverRack(kit, 1.85), x, wall + 0.42)),
      put(table, 5.4, 1.6),
      put(station, 8.25, 2.65, -0.25),
      put(buildPlant(0, 0, 1), 0.85, 3.1, 0, 0, 0.95),
    ],
    pulse: (time) => {
      cylinders.forEach(({ rim, body, glow, light }, index) => {
        const wave = 0.5 + 0.5 * Math.sin(time * 1.7 - index * 1.1);
        rim.color.copy(light).multiplyScalar(0.65 + wave * 0.6);
        body.emissiveIntensity = 0.18 + wave * 0.5;
        glow.opacity = 0.12 + wave * 0.38;
      });
      cable.opacity = 0.75 + 0.25 * Math.sin(time * 1.7 + 0.8);
    },
  };
}

const BUILDERS: Record<OfficeRoleId, (kit: Kit) => RoomBuild> = {
  architect: buildArchitect,
  "developer-1": buildDev1,
  "developer-2": buildDev2,
  publisher: buildPublisher,
  dba: buildDba,
};

const LABELS: Record<OfficeRoleId, { x: number; y: number; z: number; chip: boolean; width: number }> = {
  architect: { x: -5.85, y: 2.4, z: UPPER.back + WALL / 2 + 0.02, chip: false, width: 2.4 },
  "developer-1": { x: -1.15, y: 2.35, z: (UPPER.back + BAY.z) / 2 + 0.13, chip: false, width: 2.4 },
  "developer-2": { x: 5.95, y: 2.44, z: UPPER.back + WALL / 2 + 0.02, chip: false, width: 2.4 },
  publisher: { x: -7.6, y: 1.93, z: LOWER.back + WALL / 2 + 0.02, chip: true, width: 2.6 },
  dba: { x: 1.6, y: 1.93, z: LOWER.back + WALL / 2 + 0.02, chip: true, width: 2.6 },
};

// --- 건물 ---

function buildUpperShell(kit: Kit): THREE.Group {
  const { left, right, back, front, wall } = UPPER;
  const shell = new THREE.Group();
  // 뒤로 꺾인 부분까지 이어진 마루
  const outline = new THREE.Shape([
    new THREE.Vector2(left, -front),
    new THREE.Vector2(right, -front),
    new THREE.Vector2(right, -back),
    new THREE.Vector2(BAY.x, -back),
    new THREE.Vector2(0, -BAY.z),
    new THREE.Vector2(-BAY.x, -back),
    new THREE.Vector2(left, -back),
  ]);
  // 도형의 무늬 좌표는 m 단위라 1/2로 줄여 다른 마루와 판자 크기를 맞춘다.
  const plank = textured(floorTexture(1), 0.8);
  plank.map?.repeat.set(0.5, 0.5);
  const floor = place(new THREE.ShapeGeometry(outline), plank, 0, 0, 0, false);
  floor.rotation.x = -Math.PI / 2;
  shell.add(floor);
  shell.add(
    wallBetween(kit, left, back, -BAY.x, back, wall),
    wallBetween(kit, -BAY.x, back, 0, BAY.z, wall),
    wallBetween(kit, 0, BAY.z, BAY.x, back, wall),
    wallBetween(kit, BAY.x, back, right, back, wall),
    slopedWall(kit, left, back, front, wall, 1.5),
    slopedWall(kit, right, back, front, wall, 1.5),
  );
  // 바닥이 복도보다 높은 만큼 아래를 막는다.
  for (const x of [left, right]) shell.add(box(WALL, UPPER.floor, front - back, kit.wall, x, -UPPER.floor, (front + back) / 2));
  for (const x of [FLOOR_ROOMS.architect.maxX, FLOOR_ROOMS["developer-1"].maxX]) {
    shell.add(slopedWall(kit, x, back, front, wall, 1.2), box(0.2, wall + 0.04, 0.2, kit.trim, x, 0, back + 0.14));
  }
  return shell;
}

// 복도 쪽 앞벽: 낮은 벽, 문 세 개, 그 위의 유리 난간
function buildFrontWall(kit: Kit): THREE.Group {
  const z = UPPER.front;
  const front = new THREE.Group();
  const doors = [-6.6, 0.2, 6.9];
  const doorHalf = 0.62;
  let start = UPPER.left;
  for (const end of [...doors.map((x) => x - doorHalf), UPPER.right]) {
    const width = end - start;
    front.add(box(width, HALF_WALL, WALL, kit.wall, start + width / 2, 0, z), box(width, 0.09, 0.03, kit.trim, start + width / 2, 0, z + 0.09));
    start = end + doorHalf * 2;
  }
  const doorWood = standard("#80553a", 0.6);
  doors.forEach((x, index) => {
    for (const side of [-1, 1]) front.add(box(0.1, HALF_WALL + 0.02, WALL + 0.06, kit.trim, x + side * doorHalf, 0, z));
    if (index === 0) {
      // 열려 있는 유리문
      const leaf = group(box(1.05, 0.07, 0.06, kit.trim, 0.52, 0, 0), box(1.05, 0.07, 0.06, kit.trim, 0.52, 1.3, 0), box(0.07, 1.37, 0.06, kit.trim, 0.03, 0, 0), box(0.07, 1.37, 0.06, kit.trim, 1.02, 0, 0));
      leaf.add(box(0.95, 1.24, 0.02, kit.glass, 0.52, 0.06, 0, false), box(0.04, 0.16, 0.12, kit.metal, 0.9, 0.62, 0));
      front.add(put(leaf, x - doorHalf + 0.08, z + 0.1, -0.7));
    } else {
      front.add(box(doorHalf * 2 - 0.1, HALF_WALL - 0.04, 0.08, doorWood, x, 0.02, z), box(0.22, 0.04, 0.06, kit.metal, x + 0.36, 0.5, z + 0.07));
    }
  });
  const width = UPPER.right - UPPER.left;
  front.add(box(width, 0.07, WALL + 0.06, kit.trim, 0, HALF_WALL, z), box(width, 0.07, 0.13, kit.trim, 0, GLASS_TOP, z));
  front.add(box(width, GLASS_TOP - HALF_WALL - 0.07, 0.03, kit.glass, 0, HALF_WALL + 0.07, z, false));
  for (let index = 0; index <= 12; index += 1) {
    front.add(box(0.08, GLASS_TOP - HALF_WALL, 0.12, kit.trim, UPPER.left + (width * index) / 12, HALF_WALL, z));
  }
  return front;
}

function buildCorridor(kit: Kit): THREE.Group {
  const depth = CORRIDOR.front - CORRIDOR.back;
  const width = LOWER.right - LOWER.left;
  const tile = textured(tileTexture(width, depth), 0.7);
  tile.color.set("#fffaf0");
  return group(
    floorPlane(width, depth, tile, 0, CORRIDOR.back + depth / 2, 0),
    put(planter(kit), -3, CORRIDOR.back + 0.36),
    put(planter(kit), 3.5, CORRIDOR.back + 0.36),
  );
}

function buildLowerShell(kit: Kit): THREE.Group {
  const { left, right, back, front, wall } = LOWER;
  const depth = front - back;
  const width = right - left;
  const wood = textured(floorTexture(8), 0.8);
  wood.color.set("#fff0d8");
  const carpet = textured(fabricTexture("#343a55", "#3e4565", "#2b3048", width / 2, depth), 1);
  const shell = group(
    floorPlane(width / 2, depth, wood, left / 2, back + depth / 2, 0),
    floorPlane(width / 2, depth, carpet, right / 2, back + depth / 2, 0),
    box(width, wall, WALL, kit.wall, 0, 0, back),
    // 복도 바닥과 맞닿는 벽 윗면
    box(width + 0.3, 0.1, WALL + 0.12, kit.trim, 0, wall - 0.04, back),
    box(width, 0.12, 0.03, kit.trim, 0, 0, back + 0.1),
    slopedWall(kit, left, back, front, wall, 0.35),
    slopedWall(kit, right, back, front, wall, 0.35),
    slopedWall(kit, 0, back, front, wall, 0.16),
    box(width + 0.3, 0.1, 0.16, kit.trim, 0, -0.05, front + 0.06),
  );
  return shell;
}

function buildGlow(id: OfficeRoleId): { item: THREE.Group; glow: RoomGlow } {
  const { minX, maxX, level } = FLOOR_ROOMS[id];
  const inset = 0.16;
  const w = maxX - minX - inset * 2;
  const d = level.front - level.back - inset * 2;
  const x = (minX + maxX) / 2;
  const z = (level.front + level.back) / 2;
  const make = () => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const glow = { edges: make(), floor: make() };
  const item = group(floorPlane(w, d, glow.floor, x, z, 0.02));
  for (const side of [-1, 1]) {
    item.add(box(w + 0.07, 0.03, 0.07, glow.edges, x, 0.02, z + (side * d) / 2, false), box(0.07, 0.03, d, glow.edges, x + (side * w) / 2, 0.02, z, false));
    // 룸 모서리를 따라 서는 빛 기둥
    item.add(box(0.05, side < 0 ? level.wall - 0.2 : 0.5, 0.05, glow.edges, minX + inset, 0.02, z + (side * d) / 2, false));
    item.add(box(0.05, side < 0 ? level.wall - 0.2 : 0.5, 0.05, glow.edges, maxX - inset, 0.02, z + (side * d) / 2, false));
  }
  item.traverse((object) => {
    object.receiveShadow = false;
  });
  if (level === UPPER) {
    // 복도 쪽 유리 난간
    const rail = GLASS_TOP - UPPER.floor;
    item.add(box(w, 0.05, 0.16, glow.edges, x, rail + 0.06, level.front, false), box(w, rail - 0.5, 0.04, glow.floor, x, 0.55, level.front, false));
  }
  return { item, glow };
}

export function buildFloor(roles: OfficeRole[]): FloorModel {
  const kit: Kit = {
    ...createMaterials(),
    wall: standard("#f8eedd", 0.9),
    trim: standard("#c88f52", 0.6),
    glass: new THREE.MeshStandardMaterial({ color: "#dcecf2", roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
    rack: standard("#2b2f39", 0.45, 0.2),
  };
  const upper = group(buildUpperShell(kit));
  const lower = group(buildLowerShell(kit));
  upper.position.y = UPPER.floor;
  lower.position.y = LOWER.floor;
  const root = group(upper, buildFrontWall(kit), buildCorridor(kit), lower);

  const chairs: FloorModel["chairs"] = new Map();
  const glows: FloorModel["glows"] = new Map();
  const hitAreas: FloorModel["hitAreas"] = new Map();
  const pulses: ((time: number) => void)[] = [];
  for (const role of roles) {
    const room = FLOOR_ROOMS[role.id];
    const level = room.level === UPPER ? upper : lower;
    const built = BUILDERS[role.id](kit);
    if (built.pulse) pulses.push(built.pulse);
    level.add(...built.items);

    const spot = LABELS[role.id];
    const sign = label(role, spot.chip, spot.width);
    sign.position.set(spot.x, spot.y, spot.z);
    level.add(sign);

    const chair = put(buildChair(kit, "#3b4a78", false), room.seat.x, room.seat.z, room.seatHeading);
    chairs.set(role.id, chair);
    level.add(chair);

    const { item, glow } = buildGlow(role.id);
    glows.set(role.id, glow);
    level.add(item);

    // 룸 전체를 감싸는 보이지 않는 클릭 영역
    const height = room.level.wall - 0.3;
    const area = new THREE.Mesh(
      new THREE.BoxGeometry(room.maxX - room.minX, height, room.level.front - room.level.back),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    );
    area.position.set((room.minX + room.maxX) / 2, height / 2, (room.level.front + room.level.back) / 2);
    hitAreas.set(role.id, area);
    level.add(area);
  }
  return { root, chairs, glows, hitAreas, pulse: (time) => pulses.forEach((pulse) => pulse(time)) };
}
