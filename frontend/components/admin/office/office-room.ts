import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { AgentId } from "@/lib/agents.config";
import {
  FURNITURE,
  PARTITIONS,
  PLANTS,
  ROOM,
  SPARE_CHAIRS,
  STATIONS,
  ZONES,
} from "@/components/admin/office/office-layout";
import type { Footprint, Point, ZoneId } from "@/components/admin/office/office-layout";
import {
  fabricTexture,
  floorTexture,
  flowerTexture,
  landscapeTexture,
  screenTexture,
  tileTexture,
  woodTexture,
} from "@/components/admin/office/office-textures";
import type { ScreenKind } from "@/components/admin/office/office-textures";

const DESK_TOP = 0.74;
const PARTITION_HEIGHT = 0.95;

function standard(color: string, roughness = 0.75, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function textured(map: THREE.Texture, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness });
}

function place(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

// 가운데가 (x, z)이고 바닥이 y인 직육면체. 아래 도형들도 y는 바닥 높이다.
function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  return place(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z, shadow);
}

function rounded(w: number, h: number, d: number, radius: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  return place(new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y + h / 2, z);
}

function cylinder(top: number, bottom: number, h: number, material: THREE.Material, x: number, y: number, z: number, sides = 20): THREE.Mesh {
  return place(new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y + h / 2, z);
}

// 가운데가 (x, y, z)이고 +z를 보는 얇은 면
function plane(w: number, h: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  return place(new THREE.PlaneGeometry(w, h), material, x, y, z, false);
}

// 바닥에 눕힌 면 (구역 바닥, 러그)
function floorPlane(w: number, d: number, material: THREE.Material, x: number, z: number, y: number): THREE.Mesh {
  const mesh = place(new THREE.PlaneGeometry(w, d), material, x, y, z, false);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function group(...children: THREE.Object3D[]): THREE.Group {
  return new THREE.Group().add(...children);
}

// 앞이 +z인 가구를 평면도 자리(Footprint)에 놓는다.
function put(item: THREE.Group, spot: Footprint): THREE.Group {
  item.position.set(spot.x, 0, spot.z);
  item.rotation.y = spot.turn;
  return item;
}

function at(item: THREE.Group, point: Point, heading: number): THREE.Group {
  item.position.set(point.x, 0, point.z);
  item.rotation.y = heading;
  return item;
}

type Materials = Record<"cream" | "wood" | "darkWood" | "black" | "metal" | "white", THREE.Material>;

export type OfficeRoom = { root: THREE.Group; chairs: Map<AgentId, THREE.Group> };

// 자리마다 책상 화면에 띄울 그림
const DESK_SCREENS: Partial<Record<AgentId, ScreenKind[]>> = {
  gamer: ["game", "game"],
  "mail-manager": ["mail"],
};

export function buildRoom(): OfficeRoom {
  const materials: Materials = {
    cream: standard("#f3e3cc", 0.8),
    wood: textured(woodTexture(), 0.6),
    darkWood: standard("#7a4426", 0.55),
    black: standard("#22242a", 0.7),
    metal: standard("#c3c7cd", 0.35, 0.5),
    white: standard("#f6f4ef", 0.6),
  };
  const root = group(buildShell(materials), buildPartitions(materials));

  // 앉아서 일하는 사람의 의자 (일어나면 뒤로 밀린다)
  const chairs = new Map<AgentId, THREE.Group>();
  for (const [id, station] of Object.entries(STATIONS) as [AgentId, (typeof STATIONS)[AgentId]][]) {
    if (!station.sits) continue;
    const color = id === "producer" ? "#8a2a2a" : ["judge", "film-photographer", "announcer"].includes(id) ? "#5b3a7a" : "#2b2e34";
    const chair = at(buildChair(materials, color, id === "producer"), station.seat, station.heading);
    chairs.set(id, chair);
    root.add(chair);
  }
  SPARE_CHAIRS.forEach(({ seat, heading }) => {
    const purple = Math.hypot(seat.x, seat.z) < 2;
    root.add(at(buildChair(materials, purple ? "#5b3a7a" : "#2b2e34", false), seat, heading));
  });

  root.add(
    buildProducerOffice(materials),
    buildCafe(materials),
    buildGallery(materials),
    put(buildWorkDesk(materials, DESK_SCREENS.gamer ?? [], false), FURNITURE.gamingDeskLeft),
    put(buildWorkDesk(materials, ["game", "game"], false), FURNITURE.gamingDeskRight),
    buildMeetingTable(materials),
    buildReception(materials),
    put(buildEasel(materials), FURNITURE.easel),
    put(buildWorkDesk(materials, ["design"], true), FURNITURE.designerDesk),
    put(buildWorkDesk(materials, DESK_SCREENS["mail-manager"] ?? [], false), FURNITURE.mailDesk),
    buildMailRoom(materials),
    buildTradeCorner(materials),
  );
  PLANTS.forEach(({ x, z, scale }) => root.add(buildPlant(x, z, scale)));
  return { root, chairs };
}

// --- 바닥과 벽 ---

const ZONE_FLOORS: Record<ZoneId, () => THREE.Material> = {
  producer: () => textured(fabricTexture("#1f5a45", "#2a6b54", "#174536", 4, 4), 1),
  cafe: () => textured(fabricTexture("#8fb04c", "#9dbd5a", "#7f9e40", 3, 4), 1),
  gallery: () => textured(fabricTexture("#8fb04c", "#9dbd5a", "#7f9e40", 4, 5), 1),
  gaming: () => textured(fabricTexture("#3e5a9e", "#4a67ad", "#334c88", 4.4, 3.4), 1),
  reception: () => textured(floorTexture(6), 0.8),
  designer: () => textured(fabricTexture("#2f3e6e", "#3a4a7e", "#26335c", 3.6, 5.6), 1),
  mail: () => textured(tileTexture(3.6, 3.6), 0.6),
  trade: () => textured(tileTexture(6.6, 3.6), 0.6),
};

function buildShell({ cream, wood }: Materials): THREE.Group {
  const size = ROOM.max - ROOM.min;
  const height = ROOM.wallHeight;
  const thick = 0.2;
  const shell = group(
    floorPlane(size, size, textured(floorTexture(size), 0.8), 0, 0, 0),
    // 바닥판 두께 (마름모 아래 가장자리)
    box(size + thick * 2, 0.32, size + thick * 2, standard("#ead6bb", 0.9), 0, -0.32, 0),
  );

  // 구역 바닥 (응접 구역은 기본 마루를 그대로 쓴다)
  for (const [id, zone] of Object.entries(ZONES) as [ZoneId, (typeof ZONES)[ZoneId]][]) {
    if (id === "reception") continue;
    const w = zone.maxX - zone.minX;
    const d = zone.maxZ - zone.minZ;
    shell.add(floorPlane(w, d, ZONE_FLOORS[id](), zone.minX + w / 2, zone.minZ + d / 2, 0.004));
  }

  // 뒤쪽 두 벽 (안쪽 모서리가 화면 위 꼭짓점)
  const trim = standard("#e2c9a8", 0.8);
  shell.add(
    box(size + thick, height, thick, cream, -thick / 2, 0, ROOM.min - thick / 2),
    box(thick, height, size + thick, cream, ROOM.min - thick / 2, 0, -thick / 2),
    box(size, 0.12, 0.04, trim, 0, 0, ROOM.min + 0.02),
    box(0.04, 0.12, size, trim, ROOM.min + 0.02, 0, 0),
    box(size + thick * 2, 0.08, thick + 0.06, wood, 0, height, ROOM.min - thick / 2),
    box(thick + 0.06, 0.08, size + thick * 2, wood, ROOM.min - thick / 2, height, 0),
  );
  for (const z of [-4.1, 1.5]) shell.add(buildWindow(ROOM.min + 0.01, z, Math.PI / 2));
  for (const x of [-4.1, 2]) shell.add(buildWindow(x, ROOM.min + 0.01, 0));

  // 앞쪽 두 가장자리는 낮은 턱
  const rim = 0.38;
  shell.add(
    box(size + thick * 2, rim, thick, cream, 0, 0, ROOM.max + thick / 2),
    box(thick, rim, size + thick, cream, ROOM.max + thick / 2, 0, -thick / 2),
    box(size + thick * 2, 0.05, thick + 0.04, wood, 0, rim, ROOM.max + thick / 2),
    box(thick + 0.04, 0.05, size + thick * 2, wood, ROOM.max + thick / 2, rim, 0),
  );
  return shell;
}

// 벽에 붙은 창문. heading 방향(방 안쪽)을 본다.
function buildWindow(x: number, z: number, heading: number): THREE.Group {
  const frame = standard("#f7f3ea", 0.5);
  const glass = new THREE.MeshStandardMaterial({ color: "#8fd0f2", roughness: 0.15, metalness: 0.1, emissive: "#4aa8dc", emissiveIntensity: 0.25 });
  const window = group(box(1.5, 1.05, 0.05, frame, 0, 1.05, 0), plane(1.38, 0.93, glass, 0, 1.575, 0.03));
  for (const offset of [-0.23, 0.23]) window.add(box(0.04, 0.93, 0.02, frame, offset, 1.11, 0.04));
  window.add(box(1.38, 0.035, 0.02, frame, 0, 1.56, 0.04));
  window.position.set(x, 0, z);
  window.rotation.y = heading;
  return window;
}

// 크림색 낮은 칸막이와 나무 윗면
function buildPartitions({ cream, wood }: Materials): THREE.Group {
  const result = new THREE.Group();
  for (const [start, end] of PARTITIONS) {
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    const wall = group(box(length, PARTITION_HEIGHT, 0.12, cream, 0, 0, 0), box(length + 0.08, 0.05, 0.18, wood, 0, PARTITION_HEIGHT, 0));
    wall.position.set((start.x + end.x) / 2, 0, (start.z + end.z) / 2);
    wall.rotation.y = -Math.atan2(end.z - start.z, end.x - start.x);
    result.add(wall);
    for (const point of [start, end]) result.add(box(0.18, PARTITION_HEIGHT + 0.06, 0.18, cream, point.x, 0, point.z));
  }
  return result;
}

// --- 구역별 가구 ---

function buildProducerOffice(materials: Materials): THREE.Group {
  const { darkWood, black, metal } = materials;
  const gold = standard("#d9a441", 0.4, 0.3);
  // 사장님 책상: 사람은 -z 쪽에 앉고 +z(가운데) 쪽에 가림판이 있다.
  const desk = group(
    box(1.6, 0.06, 0.8, darkWood, 0, DESK_TOP - 0.06, 0),
    box(1.6, DESK_TOP - 0.06, 0.06, darkWood, 0, 0, 0.37),
    box(0.4, DESK_TOP - 0.06, 0.74, darkWood, -0.6, 0, 0),
    box(0.4, DESK_TOP - 0.06, 0.74, darkWood, 0.6, 0, 0),
    box(1.5, 0.04, 0.04, gold, 0, 0.52, 0.405),
    // 스탠드, 서류, 노트북
    cylinder(0.08, 0.1, 0.03, gold, 0.55, DESK_TOP, -0.15),
    cylinder(0.012, 0.012, 0.32, gold, 0.55, DESK_TOP + 0.03, -0.15, 8),
    cylinder(0.07, 0.13, 0.12, standard("#f3e3b0", 0.6), 0.55, DESK_TOP + 0.34, -0.15),
    box(0.26, 0.012, 0.34, standard("#fbfaf6", 0.9), -0.45, DESK_TOP, 0),
    rounded(0.4, 0.018, 0.28, 0.008, metal, 0, DESK_TOP, -0.1),
    box(0.36, 0.004, 0.12, black, 0, DESK_TOP + 0.018, -0.08, false),
  );
  const office = group(
    put(desk, FURNITURE.producerDesk),
    put(buildBookshelf(materials), FURNITURE.producerShelfLeft),
    put(buildBookshelf(materials), FURNITURE.producerShelfBack),
  );
  // 지구본
  const globe = group(
    cylinder(0.1, 0.12, 0.04, darkWood, 0, 0, 0),
    cylinder(0.015, 0.015, 0.5, gold, 0, 0.04, 0, 8),
    place(new THREE.SphereGeometry(0.17, 18, 14), standard("#3f86c6", 0.5), 0, 0.62, 0),
  );
  globe.position.set(-6.55, 0, -6.55);
  office.add(globe);
  return office;
}

function buildCafe(materials: Materials): THREE.Group {
  const { wood, white, black, metal, darkWood } = materials;
  const red = standard("#c0453c", 0.4);
  const { x, z } = FURNITURE.cafeCounter;
  const counter = group(
    box(0.6, 0.86, 1.6, darkWood, 0, 0, 0),
    box(0.66, 0.05, 1.66, wood, 0, 0.86, 0),
    // 커피 머신
    rounded(0.36, 0.42, 0.36, 0.03, red, -0.05, 0.91, -0.45),
    rounded(0.38, 0.12, 0.38, 0.03, black, -0.05, 1.33, -0.45),
    cylinder(0.035, 0.028, 0.07, white, 0.13, 0.91, -0.45, 14),
    // 유리병과 컵
    cylinder(0.07, 0.07, 0.24, new THREE.MeshStandardMaterial({ color: "#d8c3a0", roughness: 0.2, transparent: true, opacity: 0.8 }), 0, 0.91, 0.1),
    cylinder(0.07, 0.07, 0.2, new THREE.MeshStandardMaterial({ color: "#7a4a2e", roughness: 0.3 }), 0, 0.91, 0.32),
    cylinder(0.04, 0.032, 0.08, white, 0.15, 0.91, 0.55, 14),
    cylinder(0.04, 0.032, 0.08, white, 0.15, 0.99, 0.55, 14),
  );
  counter.position.set(x, 0, z);
  // 벽에 단 조명 세 개
  const lamps = new THREE.Group();
  for (const offset of [-0.55, 0, 0.55]) {
    lamps.add(
      box(0.3, 0.03, 0.03, metal, ROOM.min + 0.15, 1.95, z + offset),
      cylinder(0.11, 0.05, 0.14, standard("#d9a441", 0.4, 0.3), ROOM.min + 0.3, 1.82, z + offset),
    );
  }
  return group(counter, lamps, put(buildBookshelf(materials), FURNITURE.cafeShelf));
}

function buildGallery({ white, metal }: Materials): THREE.Group {
  const gold = standard("#c9a24a", 0.45, 0.35);
  const gallery = new THREE.Group();
  const frames: [number, number, number, THREE.Texture][] = [
    [3.3, 1.0, 0.75, landscapeTexture()],
    [4.6, 0.62, 0.8, flowerTexture()],
    [5.8, 0.9, 0.7, landscapeTexture()],
  ];
  for (const [z, w, h, map] of frames) {
    const art = group(box(w + 0.1, h + 0.1, 0.05, gold, 0, 1.3 - (h + 0.1) / 2, 0), plane(w, h, textured(map, 0.6), 0, 1.3, 0.03));
    art.position.set(ROOM.min + 0.03, 0, z);
    art.rotation.y = Math.PI / 2;
    gallery.add(art);
  }
  // 바퀴 달린 화이트보드
  const board = group(
    box(1.2, 0.8, 0.04, white, 0, 0.85, 0),
    box(1.26, 0.04, 0.06, metal, 0, 0.83, 0),
    box(1.26, 0.04, 0.06, metal, 0, 1.65, 0),
    box(0.04, 1.6, 0.04, metal, -0.6, 0.05, 0),
    box(0.04, 1.6, 0.04, metal, 0.6, 0.05, 0),
    box(0.5, 0.03, 0.04, standard("#3f86c6", 0.6), -0.15, 1.35, 0.025, false),
    box(0.35, 0.03, 0.04, standard("#ee7f78", 0.6), 0.1, 1.2, 0.025, false),
    box(0.6, 0.03, 0.04, standard("#5c6b7a", 0.6), 0, 1.05, 0.025, false),
  );
  for (const side of [-1, 1]) board.add(box(0.06, 0.04, 0.5, metal, side * 0.6, 0.04, 0));
  gallery.add(put(board, FURNITURE.whiteboard));
  return gallery;
}

// 사람이 +z 쪽에 앉는 책상. screens 개수만큼 모니터를 놓는다.
function buildWorkDesk({ wood, cream, metal, black }: Materials, screens: ScreenKind[], plant: boolean): THREE.Group {
  const top = DESK_TOP;
  const desk = group(box(1.54, 0.04, 0.76, wood, 0, top - 0.04, 0));
  for (const side of [-1, 1]) desk.add(box(0.05, top - 0.04, 0.7, cream, side * 0.72, 0, 0));
  const gap = screens.length > 1 ? 0.36 : 0;
  screens.forEach((kind, index) => {
    const offset = (index - (screens.length - 1) / 2) * gap * 2;
    const display = new THREE.MeshBasicMaterial({ map: screenTexture(kind), toneMapped: false });
    desk.add(
      rounded(0.22, 0.014, 0.16, 0.006, metal, offset, top, -0.2),
      box(0.06, 0.15, 0.02, metal, offset, top, -0.22),
      rounded(0.6, 0.38, 0.028, 0.012, black, offset, top + 0.1, -0.19),
      plane(0.56, 0.34, display, offset, top + 0.29, -0.174),
    );
  });
  desk.add(rounded(0.42, 0.016, 0.13, 0.006, black, 0, top, 0.14), rounded(0.06, 0.02, 0.1, 0.009, black, 0.32, top, 0.14));
  if (plant) {
    const leaf = standard("#5aa85c", 0.8);
    desk.add(cylinder(0.05, 0.038, 0.08, cream, -0.6, top, -0.22, 14));
    for (const [x, y, z] of [[-0.6, 0.12, -0.22], [-0.64, 0.1, -0.2], [-0.565, 0.1, -0.24]]) {
      desk.add(place(new THREE.IcosahedronGeometry(0.05, 1), leaf, x, top + y, z));
    }
  }
  return desk;
}

// 앞이 +z인 사무용 의자. executive면 등받이가 높은 가죽 의자다.
function buildChair({ metal }: Materials, color: string, executive: boolean): THREE.Group {
  const seat = standard(color, 0.7);
  const chair = new THREE.Group();
  for (let leg = 0; leg < 5; leg += 1) {
    const angle = (leg / 5) * Math.PI * 2;
    const arm = box(0.035, 0.03, 0.28, metal, Math.sin(angle) * 0.14, 0.07, Math.cos(angle) * 0.14);
    arm.rotation.y = angle;
    chair.add(arm, place(new THREE.SphereGeometry(0.032, 10, 8), seat, Math.sin(angle) * 0.28, 0.034, Math.cos(angle) * 0.28));
  }
  chair.add(cylinder(0.026, 0.026, 0.28, metal, 0, 0.09, 0, 12), rounded(0.46, 0.08, 0.44, 0.03, seat, 0, 0.36, 0));
  const backHeight = executive ? 0.75 : 0.5;
  const back = group(rounded(0.44, backHeight, 0.06, 0.03, seat, 0, 0, 0));
  for (const side of [-1, 1]) {
    chair.add(rounded(0.05, 0.035, 0.26, 0.015, seat, side * 0.255, 0.6, -0.04));
    chair.add(box(0.025, 0.21, 0.025, metal, side * 0.255, 0.4, -0.1));
  }
  back.position.set(0, 0.46, -0.225);
  back.rotation.x = -0.1;
  return chair.add(back);
}

// 앞이 +z인 책장
function buildBookshelf({ wood }: Materials): THREE.Group {
  const inside = standard("#5b4634", 0.9);
  const colors = ["#b4473d", "#e8e3d5", "#35588f", "#d9a441", "#3f7d67", "#6b4a8a", "#cfd6df"].map((color) => standard(color, 0.8));
  const width = 1.3;
  const height = 1.75;
  const depth = 0.34;
  const shelf = group(box(width, height, 0.03, inside, 0, 0, -depth / 2 + 0.015));
  for (const y of [0, 0.56, 0.96, 1.34, height - 0.045]) shelf.add(box(width, 0.045, depth, wood, 0, y, 0));
  for (const side of [-1, 1]) {
    shelf.add(
      box(0.045, height, depth, wood, (side * (width - 0.045)) / 2, 0, 0),
      box(0.59, 0.5, 0.025, wood, side * 0.3, 0.05, depth / 2 - 0.02),
      box(0.02, 0.1, 0.02, inside, side * 0.05, 0.28, depth / 2),
    );
  }
  [0.605, 1.005, 1.385].forEach((y, row) => {
    let x = -width / 2 + 0.08;
    for (let index = 0; x < (row === 1 ? 0.2 : 0.42); index += 1) {
      const thickness = 0.04 + ((index * 7 + row * 3) % 4) * 0.011;
      const tall = 0.22 + ((index * 5 + row) % 4) * 0.018;
      shelf.add(box(thickness, tall, 0.2, colors[(index + row * 2) % colors.length], x + thickness / 2, y, 0.02));
      x += thickness + 0.006;
    }
  });
  shelf.add(cylinder(0.06, 0.045, 0.12, colors[1], 0.4, 1.005, 0.03, 16));
  return shelf;
}

function buildMeetingTable({ white, metal }: Materials): THREE.Group {
  const rug = new THREE.MeshStandardMaterial({ map: fabricTexture("#6e3f86", "#7c4b95", "#5e3474", 4, 4), roughness: 1 });
  const border = standard("#c9a24a", 0.8);
  const ringShape = new THREE.RingGeometry(1.95, 2.08, 64).rotateX(-Math.PI / 2);
  const table = group(
    place(new THREE.CircleGeometry(1.95, 64).rotateX(-Math.PI / 2), rug, 0, 0.006, 0, false),
    place(ringShape, border, 0, 0.007, 0, false),
    cylinder(0.85, 0.85, 0.05, white, 0, DESK_TOP - 0.05, 0, 48),
    cylinder(0.08, 0.1, DESK_TOP - 0.05, metal, 0, 0, 0, 16),
    cylinder(0.4, 0.45, 0.03, metal, 0, 0, 0, 32),
  );
  // 가운데 꽃병
  table.add(cylinder(0.08, 0.06, 0.16, standard("#f6f4ef", 0.4), 0, DESK_TOP, 0, 16));
  const petals = ["#f2f2ee", "#f7c948", "#e86f8f"].map((color) => standard(color, 0.7));
  for (let index = 0; index < 7; index += 1) {
    const angle = (index / 7) * Math.PI * 2;
    table.add(place(new THREE.SphereGeometry(0.06, 10, 8), petals[index % 3], Math.sin(angle) * 0.08, DESK_TOP + 0.22, Math.cos(angle) * 0.08));
  }
  return table;
}

function buildReception(materials: Materials): THREE.Group {
  const { cream, wood, black, darkWood } = materials;
  // 안내 데스크: 사람은 -z 쪽, 손님 쪽(+z)에 둥근 가림판
  const desk = group(
    rounded(1.6, 0.95, 0.7, 0.12, cream, 0, 0, 0),
    box(1.66, 0.05, 0.76, wood, 0, 0.95, 0),
    box(1.5, 0.08, 0.02, standard("#d9a441", 0.5, 0.3), 0, 0.7, 0.355),
    rounded(0.5, 0.3, 0.03, 0.01, black, 0.2, 1, -0.1),
    cylinder(0.06, 0.05, 0.12, standard("#f6f4ef", 0.4), -0.55, 1, 0.1, 14),
  );
  const pink = standard("#f2a3b8", 0.7);
  for (let index = 0; index < 6; index += 1) {
    const angle = (index / 6) * Math.PI * 2;
    desk.add(place(new THREE.SphereGeometry(0.055, 10, 8), pink, -0.55 + Math.sin(angle) * 0.06, 1.17, 0.1 + Math.cos(angle) * 0.06));
  }
  const navy = new THREE.MeshStandardMaterial({ map: fabricTexture("#2c3a6b", "#36467a", "#25315c", 3, 2), roughness: 1 });
  const rug = floorPlane(3.2, 1.9, navy, 0, 0, 0.006);
  const rugBorder = floorPlane(3.36, 2.06, standard("#c9a24a", 0.8), 0, 0, 0.005);
  const rugGroup = group(rugBorder, rug);
  rugGroup.position.set(FURNITURE.loungeTable.x, 0, FURNITURE.loungeTable.z);
  rugGroup.rotation.y = FURNITURE.loungeTable.turn;
  const table = group(
    box(1, 0.05, 0.5, darkWood, 0, 0.36, 0),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(0.05, 0.36, 0.05, darkWood, sx * 0.44, 0, sz * 0.2))),
  );
  table.add(buildPlant(0, 0, 0.45).translateY(0.41));
  return group(
    put(desk, FURNITURE.receptionDesk),
    rugGroup,
    put(table, FURNITURE.loungeTable),
    put(buildSofa(), FURNITURE.sofaRight),
    put(buildSofa(), FURNITURE.sofaLeft),
  );
}

// 앞이 +z인 남색 2인 소파
function buildSofa(): THREE.Group {
  const fabric = standard("#26346a", 0.95);
  const cushion = standard("#2f3f7a", 0.95);
  const leg = standard("#c9a24a", 0.4, 0.4);
  const sofa = group(rounded(1.7, 0.2, 0.84, 0.05, fabric, 0, 0.14, 0), rounded(1.7, 0.62, 0.2, 0.07, fabric, 0, 0.2, -0.33));
  for (const side of [-1, 1]) {
    sofa.add(
      rounded(0.2, 0.44, 0.84, 0.07, fabric, side * 0.77, 0.16, 0),
      rounded(0.66, 0.13, 0.62, 0.05, cushion, side * 0.34, 0.32, 0.08),
      rounded(0.64, 0.36, 0.14, 0.06, cushion, side * 0.34, 0.44, -0.2),
      rounded(0.3, 0.26, 0.1, 0.05, standard("#f3e3cc", 0.9), side * 0.5, 0.48, -0.1),
      cylinder(0.022, 0.022, 0.15, leg, side * 0.76, 0, -0.34, 10),
      cylinder(0.022, 0.022, 0.15, leg, side * 0.76, 0, 0.34, 10),
    );
  }
  return sofa;
}

// 캔버스가 +z를 보는 이젤
function buildEasel({ darkWood }: Materials): THREE.Group {
  const easel = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = box(0.04, 1.7, 0.04, darkWood, side * 0.28, 0, 0);
    leg.rotation.z = side * 0.1;
    easel.add(leg);
  }
  const back = box(0.04, 1.6, 0.04, darkWood, 0, 0, -0.3);
  back.rotation.x = -0.18;
  easel.add(back, box(0.7, 0.04, 0.08, darkWood, 0, 0.75, 0.02));
  easel.add(box(0.66, 0.5, 0.03, standard("#f6f4ef", 0.8), 0, 0.79, 0.03), plane(0.6, 0.44, textured(landscapeTexture(), 0.7), 0, 1.04, 0.05));
  return easel;
}

function buildMailRoom(materials: Materials): THREE.Group {
  const { metal } = materials;
  const cardboard = standard("#c89a5a", 0.9);
  const tape = standard("#e8d7b0", 0.9);
  const room = new THREE.Group();
  for (const spot of [FURNITURE.mailShelfLeft, FURNITURE.mailShelfRight]) {
    const shelf = new THREE.Group();
    for (const y of [0.05, 0.6, 1.15, 1.7]) shelf.add(box(1.4, 0.03, 0.42, metal, 0, y, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) shelf.add(box(0.03, 1.75, 0.03, metal, sx * 0.68, 0, sz * 0.19));
    [0.08, 0.63, 1.18].forEach((y, row) => {
      for (let index = 0; index < 3; index += 1) {
        const w = 0.3 + ((index + row) % 2) * 0.08;
        const h = 0.24 + ((index * 2 + row) % 3) * 0.06;
        shelf.add(box(w, h, 0.32, cardboard, -0.45 + index * 0.45, y, 0), box(w + 0.005, 0.02, 0.06, tape, -0.45 + index * 0.45, y + h, 0));
      }
    });
    room.add(put(shelf, spot));
  }
  // 빨간 우체통
  const red = standard("#d23a2e", 0.45);
  const mailbox = group(
    cylinder(0.24, 0.24, 1, red, 0, 0, 0, 24),
    place(new THREE.SphereGeometry(0.24, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 1, 0),
    box(0.26, 0.04, 0.04, standard("#2a2a2a", 0.6), 0, 0.82, 0.23),
    box(0.3, 0.06, 0.3, standard("#3a3a3a", 0.6), 0, 0, 0),
  );
  room.add(put(mailbox, { ...FURNITURE.mailbox, turn: -Math.PI / 4 }));
  // 바닥의 택배 상자
  room.add(box(0.4, 0.3, 0.35, cardboard, 6.4, 0, -4.6), box(0.3, 0.22, 0.3, cardboard, 6.45, 0.3, -4.6));
  return room;
}

function buildTradeCorner({ white, metal, black }: Materials): THREE.Group {
  const cork = standard("#b98a55", 0.95);
  const board = group(box(1.6, 1, 0.05, standard("#7a4426", 0.6), 0, 1.05, 0), box(1.5, 0.9, 0.02, cork, 0, 1.1, 0.03));
  const notes = ["#ffd166", "#f2a3b8", "#7fa8f0", "#5ec9a4", "#f6f4ef", "#ffd166"];
  notes.forEach((color, index) => {
    board.add(box(0.26, 0.2, 0.01, standard(color, 0.9), -0.55 + (index % 3) * 0.55, index < 3 ? 1.65 : 1.3, 0.045, false));
  });
  const copier = group(
    box(0.8, 0.85, 0.7, standard("#e6e8eb", 0.5), 0, 0, 0),
    box(0.8, 0.2, 0.55, standard("#d0d4d9", 0.5), 0, 0.85, -0.07),
    box(0.3, 0.02, 0.2, black, 0.15, 1.05, 0.05, false),
    box(0.6, 0.03, 0.3, white, 0, 0.6, 0.38),
  );
  const cabinets = new THREE.Group();
  for (const offset of [-0.3, 0.3]) {
    cabinets.add(box(0.58, 1.2, 0.5, standard("#c9ced5", 0.5, 0.2), offset, 0, 0));
    for (const y of [0.25, 0.6, 0.95]) cabinets.add(box(0.2, 0.03, 0.02, metal, offset, y, 0.26, false));
  }
  const binders = ["#3f86c6", "#3f7d67", "#d9a441", "#35588f"];
  binders.forEach((color, index) => cabinets.add(box(0.08, 0.3, 0.26, standard(color, 0.7), -0.45 + index * 0.1, 1.2, 0)));
  return group(put(board, FURNITURE.tradeBoard), put(copier, FURNITURE.copier), put(cabinets, FURNITURE.cabinets));
}

function buildPlant(x: number, z: number, scale: number): THREE.Group {
  const greens = ["#3f8f4c", "#57a85a", "#2f7a43"].map((color) => standard(color));
  const plant = group(
    cylinder(0.2, 0.14, 0.32, standard("#f3e3cc", 0.6), 0, 0, 0, 24),
    cylinder(0.18, 0.18, 0.01, standard("#4a372a", 1), 0, 0.315, 0, 24),
  );
  const shape = new THREE.SphereGeometry(0.5, 10, 8).scale(0.13, 1, 0.035).translate(0, 0.5, 0);
  for (let index = 0; index < 15; index += 1) {
    const leaf = place(shape, greens[index % 3], 0, 0.3, 0);
    leaf.rotation.set(0.16 + (index % 5) * 0.2, index * 2.4, 0, "YXZ");
    leaf.scale.setScalar(0.92 - (index % 5) * 0.08);
    plant.add(leaf);
  }
  plant.position.set(x, 0, z);
  plant.scale.setScalar(scale);
  return plant;
}
