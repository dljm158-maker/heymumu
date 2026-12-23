import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { woodTexture } from "@/components/admin/office/office-textures";

// 사무실과 라운지의 가구를 만드는 데 함께 쓰는 도형, 재질, 가구

export const DESK_TOP = 0.74;

export function standard(color: string, roughness = 0.75, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

export function textured(map: THREE.Texture, roughness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map, roughness });
}

export function place(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
}

// 가운데가 (x, z)이고 바닥이 y인 직육면체. 아래 도형들도 y는 바닥 높이다.
export function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  return place(new THREE.BoxGeometry(w, h, d), material, x, y + h / 2, z, shadow);
}

export function rounded(w: number, h: number, d: number, radius: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  return place(new RoundedBoxGeometry(w, h, d, 3, radius), material, x, y + h / 2, z);
}

export function cylinder(top: number, bottom: number, h: number, material: THREE.Material, x: number, y: number, z: number, sides = 20): THREE.Mesh {
  return place(new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y + h / 2, z);
}

// 가운데가 (x, y, z)이고 +z를 보는 얇은 면
export function plane(w: number, h: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  return place(new THREE.PlaneGeometry(w, h), material, x, y, z, false);
}

// 바닥에 눕힌 면 (구역 바닥, 러그)
export function floorPlane(w: number, d: number, material: THREE.Material, x: number, z: number, y: number): THREE.Mesh {
  const mesh = place(new THREE.PlaneGeometry(w, d), material, x, y, z, false);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  return new THREE.Group().add(...children);
}

export type Materials = Record<"cream" | "wood" | "darkWood" | "black" | "metal" | "white", THREE.Material>;

// 가구에 함께 쓰는 재질. 장면마다 새로 만든다. (장면을 닫을 때 함께 지운다)
export function createMaterials(): Materials {
  return {
    cream: standard("#f3e3cc", 0.8),
    wood: textured(woodTexture(), 0.6),
    darkWood: standard("#7a4426", 0.55),
    black: standard("#22242a", 0.7),
    metal: standard("#c3c7cd", 0.35, 0.5),
    white: standard("#f6f4ef", 0.6),
  };
}

// 앞이 +z인 사무용 의자. executive면 등받이가 높은 가죽 의자다.
export function buildChair({ metal }: Materials, color: string, executive: boolean): THREE.Group {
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
export function buildBookshelf({ wood }: Materials): THREE.Group {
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

export function buildPlant(x: number, z: number, scale: number): THREE.Group {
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
