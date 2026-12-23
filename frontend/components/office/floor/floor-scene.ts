import * as THREE from "three";
import type { OfficeRole, OfficeRoleId } from "@/lib/office-roles";
import { OfficeCharacter } from "@/components/admin/office/office-character";
import { distance } from "@/components/admin/office/office-layout";
import { disposeScene } from "@/components/admin/office/office-scene";
import { BAY, CORRIDOR, FLOOR_ROOMS, LOWER, UPPER } from "@/components/office/floor/floor-layout";
import { buildFloor } from "@/components/office/floor/floor-model";
import { FloorMotion } from "@/components/office/floor/floor-motion";

export type RoomPresence = "empty" | "other" | "me";

export type FloorSceneOptions = {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  roles: OfficeRole[];
  presence: Record<OfficeRoleId, RoomPresence>;
  labels: Map<OfficeRoleId, HTMLElement>;
  corridor: HTMLElement;
  reducedMotion: boolean;
  onSelect: (id: OfficeRoleId) => void;
};

export type FloorScene = {
  setHovered: (id: OfficeRoleId | null) => void;
  setPresence: (presence: Record<OfficeRoleId, RoomPresence>) => void;
  dispose: () => void;
};

const AWAY_SECONDS = 60; // 이만큼 입력이 없으면 내 캐릭터가 일어나 스트레칭한다
const CHAIR_PUSH = 0.38;
const FRAME_MARGIN = 1.03;
const HOVER_COLOR = new THREE.Color("#7cc4ff");
const MINE_COLOR = new THREE.Color("#ffc53d");
// 앞쪽 위에서 내려다본다. 살짝 원근감이 있다.
const CAMERA_DIRECTION = new THREE.Vector3(0, 0.8, 1).normalize();

// 화면에 모두 들어와야 하는 건물의 끝점
const FRAME_POINTS = [
  ...[UPPER.left, UPPER.right].map((x) => new THREE.Vector3(x, UPPER.floor + UPPER.wall, UPPER.back)),
  new THREE.Vector3(0, UPPER.floor + UPPER.wall, BAY.z),
  ...[LOWER.left, LOWER.right].flatMap((x) => [new THREE.Vector3(x, 0, LOWER.back), new THREE.Vector3(x, LOWER.floor - 0.05, LOWER.front + 0.15)]),
];

// 건물이 화면 가운데에 꽉 차도록 카메라 거리와 위치를 맞춘다.
function fitCamera(camera: THREE.PerspectiveCamera, aspect: number): void {
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  const target = new THREE.Vector3(0, 0, -1.5);
  const up = new THREE.Vector3();
  const point = new THREE.Vector3();
  let reach = 40;
  for (let pass = 0; pass < 12; pass += 1) {
    camera.position.copy(target).addScaledVector(CAMERA_DIRECTION, reach);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const projected = FRAME_POINTS.map((corner) => point.copy(corner).project(camera).clone());
    const top = Math.max(...projected.map(({ y }) => y));
    const bottom = Math.min(...projected.map(({ y }) => y));
    const wide = Math.max(...projected.map(({ x }) => Math.abs(x)));
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * reach;
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    target.addScaledVector(up, ((top + bottom) / 2) * halfHeight);
    reach *= Math.max(wide, (top - bottom) / 2) * FRAME_MARGIN;
  }
  camera.position.copy(target).addScaledVector(CAMERA_DIRECTION, reach);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

function addLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight("#fffaf2", "#b9a48c", 2));
  const sun = new THREE.DirectionalLight("#fff1dc", 1.9);
  sun.position.set(-6, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 1, far: 40 });
  const fill = new THREE.DirectionalLight("#dfe9ff", 0.6);
  fill.position.set(8, 6, 8);
  scene.add(sun, sun.target, fill);
}

// 사무실 3D 장면을 만들고 매 프레임 움직인다. WebGL을 쓸 수 없으면 오류를 던진다.
export function createFloorScene(options: FloorSceneOptions): FloorScene {
  const { container, canvas, roles, labels, corridor, reducedMotion, onSelect } = options;
  let { presence } = options;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 16 / 9, 1, 200);
  addLights(scene);
  const model = buildFloor(roles);
  scene.add(model.root);

  const people = roles.map((role, index) => {
    const character = new OfficeCharacter(role.look);
    // 캐릭터는 바닥 높이가 다른 룸에 있으므로 룸 높이의 그룹에 넣는다.
    const level = new THREE.Group().add(character.group);
    level.position.y = FLOOR_ROOMS[role.id].level.floor;
    scene.add(level);
    return { id: role.id, character, motion: new FloorMotion(FLOOR_ROOMS[role.id], role.name, index, presence[role.id] !== "empty") };
  });

  let hovered: OfficeRoleId | null = null;
  let width = 0;
  let height = 0;
  let time = 0;
  let last = 0;
  let frame = 0;
  let visible = true;
  let lastInput = performance.now();

  function resize(): void {
    width = container.clientWidth;
    height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    fitCamera(camera, width / height);
    draw(0);
  }

  function draw(delta: number): void {
    time += delta;
    const away = performance.now() - lastInput > AWAY_SECONDS * 1000;
    people.forEach(({ id, character, motion }) => {
      motion.update(delta, { occupied: presence[id] !== "empty", away: presence[id] === "me" && away, hovered: hovered === id });
      character.update(motion, time, delta, hovered === id);
      moveChair(id, motion, delta);
      updateGlow(id, delta);
    });
    model.pulse(time);
    renderer.render(scene, camera);
    placeLabels();
  }

  // 앉으면 의자를 당기고 일어나면 뒤로 민다.
  function moveChair(id: OfficeRoleId, motion: FloorMotion, delta: number): void {
    const chair = model.chairs.get(id);
    if (!chair) return;
    const { seat, seatHeading } = FLOOR_ROOMS[id];
    const seated = distance(motion.position, seat) < 0.1 ? motion.sitting : 0;
    const push = CHAIR_PUSH * (1 - seated);
    const blend = delta === 0 ? 1 : 1 - Math.exp(-8 * delta);
    chair.position.x += (seat.x - Math.sin(seatHeading) * push - chair.position.x) * blend;
    chair.position.z += (seat.z - Math.cos(seatHeading) * push - chair.position.z) * blend;
    chair.rotation.y = seated > 0.5 ? motion.heading : chair.rotation.y;
  }

  // 마우스를 올린 룸은 푸르게, 내 룸은 은은한 금색으로 테두리가 빛난다.
  function updateGlow(id: OfficeRoleId, delta: number): void {
    const glow = model.glows.get(id);
    if (!glow) return;
    const over = hovered === id;
    const mine = presence[id] === "me";
    const blend = delta === 0 ? 1 : 1 - Math.exp(-7 * delta);
    const wanted = over ? 0.85 + Math.sin(time * 3) * 0.12 : mine ? 0.7 : 0;
    glow.edges.opacity += (wanted - glow.edges.opacity) * blend;
    glow.floor.opacity += ((over ? 0.16 : mine ? 0.07 : 0) - glow.floor.opacity) * blend;
    if (over || mine) {
      glow.edges.color.copy(over ? HOVER_COLOR : MINE_COLOR);
      glow.floor.color.copy(glow.edges.color);
    }
  }

  // --- 이름표 ---
  const point = new THREE.Vector3();
  function moveTo(element: HTMLElement, x: number, y: number, z: number, anchor: "below" | "center"): void {
    point.set(x, y, z).project(camera);
    const { offsetWidth, offsetHeight } = element;
    const top = ((1 - point.y) / 2) * height - (anchor === "center" ? offsetHeight / 2 : 0);
    const left = ((point.x + 1) / 2) * width - offsetWidth / 2;
    const clampedLeft = THREE.MathUtils.clamp(left, 4, Math.max(4, width - offsetWidth - 4));
    const clampedTop = THREE.MathUtils.clamp(top, 4, Math.max(4, height - offsetHeight - 4));
    element.style.transform = `translate(${clampedLeft.toFixed(1)}px, ${clampedTop.toFixed(1)}px)`;
    element.style.visibility = "visible";
  }

  function placeLabels(): void {
    moveTo(corridor, 0, 0, (CORRIDOR.back + CORRIDOR.front) / 2 + 0.3, "center");
    people.forEach(({ id, motion }) => {
      const element = labels.get(id);
      if (!element) return;
      const { x, z } = motion.position;
      const { floor } = FLOOR_ROOMS[id].level;
      moveTo(element, x, floor, z + 0.12, "below");
    });
  }

  // --- 마우스 ---
  const raycaster = new THREE.Raycaster();
  function roomAt(event: MouseEvent): OfficeRoleId | null {
    const bounds = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, 1 - ((event.clientY - bounds.top) / bounds.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects([...model.hitAreas.values()], false);
    for (const [id, area] of model.hitAreas) if (area === hit?.object) return id;
    return null;
  }

  function setHovered(id: OfficeRoleId | null): void {
    if (hovered === id) return;
    hovered = id;
    if (reducedMotion) draw(0);
  }

  const handleMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return; // 손가락으로 누를 때는 바로 정보 창을 연다
    const id = roomAt(event);
    canvas.style.cursor = id ? "pointer" : "default";
    setHovered(id);
  };
  const handleLeave = () => setHovered(null);
  const handleClick = (event: MouseEvent) => {
    const id = roomAt(event);
    if (id) onSelect(id);
  };
  const handleInput = () => {
    lastInput = performance.now();
  };
  canvas.addEventListener("pointermove", handleMove);
  canvas.addEventListener("pointerleave", handleLeave);
  canvas.addEventListener("click", handleClick);
  const inputEvents = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
  inputEvents.forEach((name) => window.addEventListener(name, handleInput, { passive: true }));

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  // 화면 밖으로 스크롤되면 계산을 쉰다.
  const visibilityObserver = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
  });
  visibilityObserver.observe(container);
  resize();

  function tick(now: number): void {
    frame = requestAnimationFrame(tick);
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (visible && delta > 0) draw(delta);
  }
  // '동작 줄이기'를 켠 사람에게는 멈춘 장면만 보여 준다.
  if (!reducedMotion) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  return {
    setHovered,
    setPresence: (next) => {
      presence = next;
      if (reducedMotion) draw(0);
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener("pointermove", handleMove);
      canvas.removeEventListener("pointerleave", handleLeave);
      canvas.removeEventListener("click", handleClick);
      inputEvents.forEach((name) => window.removeEventListener(name, handleInput));
      disposeScene(scene);
      renderer.dispose();
    },
  };
}
