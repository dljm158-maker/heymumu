import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { DeskId } from "@/lib/agents.config";
import { DESK_CLUSTER, DESKS, REST_SPOTS, ROOM } from "@/components/admin/office/office-layout";
import {
  carpetTexture,
  concreteTexture,
  landscapeTexture,
  posterTexture,
  screenTexture,
  woodTexture,
} from "@/components/admin/office/office-textures";
import type { ScreenKind } from "@/components/admin/office/office-textures";

const DESK_TOP = 0.74;

function standard(color: string, roughness = 0.75, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function textured(map: THREE.Texture, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness });
}

function glass(color: string, opacity: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, opacity, transparent: true, roughness: 0.1, metalness: 0.1, depthWrite: false });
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

// 가운데가 (x, y, z)인 얇은 면
function plane(w: number, h: number, material: THREE.Material, x: number, y: number, z: number, turn = 0): THREE.Mesh {
  const mesh = place(new THREE.PlaneGeometry(w, h), material, x, y, z, false);
  mesh.rotation.y = turn;
  return mesh;
}

function group(...children: THREE.Object3D[]): THREE.Group {
  return new THREE.Group().add(...children);
}

type Materials = Record<"white" | "frame" | "black" | "metal" | "wood", THREE.Material>;

export type OfficeRoom = { root: THREE.Group; chairs: Map<DeskId, THREE.Group> };

export function buildRoom(): OfficeRoom {
  const materials: Materials = {
    white: standard("#eeefef", 0.7),
    frame: standard("#f4f5f7", 0.5),
    black: standard("#1d1f24", 0.7),
    metal: standard("#c3c7cd", 0.35, 0.5),
    wood: textured(woodTexture(), 0.6),
  };
  const devices: Record<DeskId, { screen: ScreenKind; laptop: boolean }> = {
    "front-left": { screen: "mail", laptop: false },
    "front-right": { screen: "planning", laptop: true },
    "back-left": { screen: "document", laptop: false },
    "back-right": { screen: "chart", laptop: true },
  };

  const root = group(buildShell(materials), buildPartitions(materials));
  const chairs = new Map<DeskId, THREE.Group>();
  for (const id of ["front-left", "front-right", "back-left", "back-right"] as const) {
    const spot = DESKS[id];
    const desk = buildDesk(materials, devices[id].screen, devices[id].laptop);
    desk.position.set(spot.deskX, 0, spot.deskZ);
    // 책상은 앉는 사람이 +z 쪽에 있는 모양으로 만들었으므로, 안쪽 자리는 반 바퀴 돌린다.
    desk.rotation.y = spot.heading - Math.PI;
    const chair = buildChair(materials);
    chair.position.set(spot.seat.x, 0, spot.seat.z);
    chair.rotation.y = spot.heading;
    chairs.set(id, chair);
    root.add(desk, chair);
  }
  root.add(buildBookshelf(materials), buildPlant(-4.5, -2.15, 1), buildPlant(4.45, 2.85, 0.8));
  root.add(buildSofa(), buildCoffeeStation(materials));
  return { root, chairs };
}

function buildShell({ white, frame, metal }: Materials): THREE.Group {
  const width = ROOM.maxX - ROOM.minX;
  const depth = ROOM.maxZ - ROOM.minZ;
  const height = ROOM.wallHeight;
  const thick = 0.16;
  const gray = textured(concreteTexture("#8b8d8e", "#a7a9a9", "#6d6f71"), 0.95);
  const blue = textured(concreteTexture("#a9bacb", "#c6d3df", "#8da0b3"), 0.95);

  const floor = plane(width, depth, textured(carpetTexture(), 1), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  const shell = group(floor, box(width + thick * 2, 0.12, depth + thick, standard("#33353a", 0.9), 0, -0.125, -thick / 2));

  // 벽: 흰 벽체 안쪽에 콘크리트 무늬 면을 붙인다.
  shell.add(
    box(width + thick * 2, height, thick, white, 0, 0, ROOM.minZ - thick / 2),
    box(thick, height, depth, white, ROOM.minX - thick / 2, 0, 0),
    box(thick, height, depth, white, ROOM.maxX + thick / 2, 0, 0),
    plane(width, height, gray, 0, height / 2, ROOM.minZ + 0.005),
    plane(depth, height, blue, ROOM.minX + 0.005, height / 2, 0, Math.PI / 2),
    plane(depth, height, gray, ROOM.maxX - 0.005, height / 2, 0, -Math.PI / 2),
  );

  // 뒷벽 창문 (밤이라 어두운 유리)
  const night = standard("#3a4557", 0.15, 0.4);
  const wallZ = ROOM.minZ;
  shell.add(box(2.9, 1.5, 0.06, frame, -0.95, 0.85, wallZ + 0.03), box(3, 0.06, 0.16, frame, -0.95, 0.8, wallZ + 0.08));
  for (const x of [-1.62, -0.28]) shell.add(box(1.24, 1.32, 0.02, night, x, 0.94, wallZ + 0.065, false));

  // 풍경 그림
  shell.add(box(1.5, 1.06, 0.05, white, 2.2, 1.22, wallZ + 0.03));
  shell.add(plane(1.44, 1, textured(landscapeTexture(), 0.6), 2.2, 1.75, wallZ + 0.06));

  shell.add(buildAirConditioner(3.95, 2.08, wallZ + 0.13, 0), buildAirConditioner(ROOM.maxX - 0.13, 2.05, 2.1, -Math.PI / 2));
  shell.add(buildGlassDoor(frame, metal, night));

  // 오른쪽 벽 포스터
  shell.add(box(0.04, 1.36, 1, white, ROOM.maxX - 0.02, 0.62, 2.15));
  shell.add(plane(0.94, 1.3, textured(posterTexture(), 0.7), ROOM.maxX - 0.045, 1.3, 2.15, -Math.PI / 2));
  return shell;
}

function buildGlassDoor(frame: THREE.Material, metal: THREE.Material, night: THREE.Material): THREE.Group {
  const x = ROOM.maxX;
  const z = -0.45;
  const pane = glass("#c9dcea", 0.28);
  const door = group(
    box(0.3, 2.45, 0.3, frame, x - 0.12, 0, z - 1.25),
    box(0.3, 2.45, 0.3, frame, x - 0.12, 0, z + 1.25),
    box(0.3, 0.32, 2.8, frame, x - 0.12, 2.13, z),
    box(0.02, 2.13, 2.2, night, x - 0.03, 0, z, false),
  );
  for (const side of [-1, 1]) {
    door.add(
      box(0.03, 2.08, 1.07, pane, x - 0.1, 0.03, z + side * 0.55, false),
      box(0.05, 0.08, 1.07, metal, x - 0.1, 0, z + side * 0.55),
      cylinder(0.016, 0.016, 0.62, metal, x - 0.19, 0.78, z + side * 0.12, 10),
      box(0.08, 0.02, 0.02, metal, x - 0.15, 0.84, z + side * 0.12),
      box(0.08, 0.02, 0.02, metal, x - 0.15, 1.33, z + side * 0.12),
    );
  }
  return door;
}

function buildAirConditioner(x: number, y: number, z: number, turn: number): THREE.Group {
  const unit = group(
    rounded(1, 0.3, 0.24, 0.05, standard("#f5f6f6", 0.45), 0, 0, 0),
    box(0.86, 0.035, 0.02, standard("#8d9196", 0.6), 0, 0.04, 0.118),
  );
  unit.position.set(x, y, z);
  unit.rotation.y = turn;
  return unit;
}

// 흰 프레임 + 파란 하단 패널 + 유리 상단으로 된 칸막이
function buildPartitions({ frame }: Materials): THREE.Group {
  const navy = standard("#1f3f96", 0.8);
  const pane = glass("#dcebf6", 0.22);
  const height = 1.22;
  const middle = 0.76;
  const post = 0.055;
  const result = new THREE.Group();

  // length 방향이 x축인 칸막이 한 장. 세로로 쓸 때는 돌린다.
  const panel = (length: number, x: number, z: number, turn: number) => {
    const item = group(
      box(length, middle - 0.08, 0.03, navy, 0, 0.08, 0),
      box(length, 0.05, 0.05, frame, 0, middle, 0),
      box(length, 0.05, 0.05, frame, 0, height - 0.05, 0),
      box(length, 0.04, 0.05, frame, 0, 0.05, 0),
      box(length, height - middle - 0.1, 0.012, pane, 0, middle + 0.05, 0, false),
    );
    item.position.set(x, 0, z);
    item.rotation.y = turn;
    result.add(item);
  };
  const { x: centerX, z: centerZ, deskWidth, deskDepth } = DESK_CLUSTER;
  for (const side of [-1, 1]) panel(deskWidth, centerX + (side * deskWidth) / 2, centerZ, 0);
  for (const column of [-1, 0, 1]) {
    for (const side of [-1, 1]) {
      panel(deskDepth, centerX + column * deskWidth, centerZ + (side * deskDepth) / 2, Math.PI / 2);
    }
    for (const row of [-1, 0, 1]) {
      result.add(box(post, height + 0.02, post, frame, centerX + column * deskWidth, 0, centerZ + row * deskDepth));
    }
  }
  return result;
}

function buildDesk({ wood, frame, metal, black }: Materials, screen: ScreenKind, laptop: boolean): THREE.Group {
  const top = DESK_TOP;
  const desk = group(box(1.54, 0.04, 0.76, wood, 0, top - 0.04, 0), box(1.5, 0.05, 0.04, frame, 0, top - 0.09, 0.34));
  const display = new THREE.MeshBasicMaterial({ map: screenTexture(screen), toneMapped: false });
  if (laptop) {
    const lid = group(rounded(0.46, 0.3, 0.014, 0.006, metal, 0, 0, 0), plane(0.43, 0.27, display, 0, 0.15, 0.009));
    lid.position.set(0, top + 0.015, -0.055);
    lid.rotation.x = -0.28;
    desk.add(rounded(0.46, 0.02, 0.31, 0.008, metal, 0, top, 0.1), box(0.4, 0.004, 0.13, black, 0, top + 0.019, 0.06, false), lid);
  } else {
    desk.add(
      rounded(0.24, 0.014, 0.17, 0.006, metal, 0, top, -0.17),
      box(0.07, 0.16, 0.02, metal, 0, top, -0.2),
      rounded(0.66, 0.42, 0.028, 0.012, metal, 0, top + 0.1, -0.17),
      plane(0.62, 0.36, display, 0, top + 0.32, -0.154),
      rounded(0.42, 0.016, 0.13, 0.006, frame, 0, top, 0.14),
      rounded(0.06, 0.02, 0.1, 0.009, frame, 0.3, top, 0.14),
    );
  }

  // 책상 위 소품: 컵, 서류, 작은 화분
  const sheets = box(0.21, 0.012, 0.29, standard("#fbfaf6", 0.9), -0.5, top, 0.08);
  sheets.rotation.y = 0.18;
  desk.add(sheets, cylinder(0.038, 0.032, 0.085, standard(laptop ? "#f2b84b" : "#e8ecf2", 0.5), 0.5, top, 0.02, 16));
  if (laptop) {
    const leaf = standard("#5aa85c", 0.8);
    desk.add(cylinder(0.05, 0.038, 0.08, frame, -0.6, top, -0.22, 14));
    for (const [x, y, z] of [[-0.6, 0.12, -0.22], [-0.64, 0.1, -0.2], [-0.565, 0.1, -0.24]]) {
      desk.add(place(new THREE.IcosahedronGeometry(0.05, 1), leaf, x, top + y, z));
    }
  }
  return desk;
}

// 앞이 +z인 검은 메쉬 의자
function buildChair({ black, metal }: Materials): THREE.Group {
  const chair = new THREE.Group();
  for (let leg = 0; leg < 5; leg += 1) {
    const angle = (leg / 5) * Math.PI * 2;
    const arm = box(0.035, 0.03, 0.28, metal, Math.sin(angle) * 0.14, 0.07, Math.cos(angle) * 0.14);
    arm.rotation.y = angle;
    chair.add(arm, place(new THREE.SphereGeometry(0.032, 10, 8), black, Math.sin(angle) * 0.28, 0.034, Math.cos(angle) * 0.28));
  }
  chair.add(cylinder(0.026, 0.026, 0.28, metal, 0, 0.09, 0, 12), rounded(0.46, 0.07, 0.44, 0.03, black, 0, 0.36, 0));

  const back = group(rounded(0.42, 0.5, 0.03, 0.014, standard("#2b2e34", 0.9), 0, 0, 0));
  for (const side of [-1, 1]) {
    back.add(box(0.025, 0.54, 0.035, metal, side * 0.215, -0.04, 0));
    chair.add(rounded(0.045, 0.03, 0.24, 0.014, black, side * 0.255, 0.6, -0.04));
    chair.add(box(0.025, 0.21, 0.025, metal, side * 0.255, 0.4, -0.1));
  }
  for (const y of [0.06, 0.44]) back.add(box(0.43, 0.02, 0.04, metal, 0, y, -0.004));
  back.position.set(0, 0.46, -0.225);
  back.rotation.x = -0.1;
  return chair.add(back);
}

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
      // 아래 칸은 문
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
  shelf.position.set(REST_SPOTS.bookshelf.point.x, 0, ROOM.minZ + depth / 2 + 0.01);
  return shelf;
}

function buildPlant(x: number, z: number, scale: number): THREE.Group {
  const greens = ["#3f8f4c", "#57a85a", "#2f7a43"].map((color) => standard(color));
  const plant = group(
    cylinder(0.2, 0.14, 0.32, standard("#eceae5", 0.6), 0, 0, 0, 24),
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

function buildSofa(): THREE.Group {
  const fabric = standard("#8d8983", 0.95);
  const cushion = standard("#9a968f", 0.95);
  const leg = standard("#c9ccd1", 0.35, 0.5);
  const sofa = group(rounded(2.05, 0.2, 0.84, 0.05, fabric, 0, 0.14, 0), rounded(2.05, 0.62, 0.2, 0.07, fabric, 0, 0.2, -0.33));
  for (const side of [-1, 1]) {
    sofa.add(
      rounded(0.2, 0.44, 0.84, 0.07, fabric, side * 0.94, 0.16, 0),
      rounded(0.82, 0.13, 0.62, 0.05, cushion, side * 0.42, 0.32, 0.08),
      rounded(0.8, 0.36, 0.14, 0.06, cushion, side * 0.42, 0.44, -0.2),
      cylinder(0.022, 0.022, 0.15, leg, side * 0.92, 0, -0.34, 10),
      cylinder(0.022, 0.022, 0.15, leg, side * 0.92, 0, 0.34, 10),
    );
  }
  sofa.position.set(2.175, 0, ROOM.minZ + 0.46);
  return sofa;
}

function buildCoffeeStation({ wood, white, black, metal }: Materials): THREE.Group {
  const red = standard("#c0453c", 0.4);
  const station = group(
    box(1.1, 0.8, 0.5, white, 0, 0, 0),
    box(1.16, 0.04, 0.56, wood, 0, 0.8, 0),
    box(0.012, 0.66, 0.01, metal, 0, 0.07, 0.253),
    // 커피 머신
    rounded(0.36, 0.09, 0.36, 0.02, black, -0.22, 0.84, 0),
    rounded(0.36, 0.42, 0.16, 0.03, red, -0.22, 0.84, -0.1),
    rounded(0.36, 0.14, 0.34, 0.03, red, -0.22, 1.14, -0.01),
    cylinder(0.022, 0.016, 0.06, metal, -0.22, 1.08, 0.07, 12),
    cylinder(0.035, 0.028, 0.07, white, -0.22, 0.93, 0.07, 14),
    box(0.03, 0.015, 0.005, new THREE.MeshBasicMaterial({ color: "#6df0a8" }), -0.1, 1.2, 0.162, false),
    // 쌓아 둔 컵과 원두 통
    cylinder(0.042, 0.032, 0.08, white, 0.14, 0.84, 0.05, 14),
    cylinder(0.042, 0.032, 0.08, white, 0.25, 0.84, 0.05, 14),
    cylinder(0.042, 0.032, 0.08, white, 0.195, 0.92, 0.05, 14),
    cylinder(0.07, 0.07, 0.22, wood, 0.42, 0.84, -0.06, 18),
  );
  station.position.set(REST_SPOTS.coffee.point.x, 0, ROOM.minZ + 0.32);
  return station;
}
