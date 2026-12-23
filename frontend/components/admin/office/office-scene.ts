import * as THREE from "three";
import { AgentMachine, updateConversations } from "@/components/admin/office/agent-machine";
import type { AgentStatus, OfficeActor } from "@/components/admin/office/agent-machine";
import { OfficeCharacter } from "@/components/admin/office/office-character";
import { distance, FURNITURE, LANDMARKS, ROOM, STATIONS } from "@/components/admin/office/office-layout";
import type { LandmarkId, OfficeActorId } from "@/components/admin/office/office-layout";
import { buildRoom } from "@/components/admin/office/office-room";

// action: 그 사람을 골랐을 때 머리 위에 뜨는 버튼 (없는 사람도 있다)
export type AgentLabels = { bubble: HTMLElement; tag: HTMLElement; action: HTMLElement | null };

export type OfficeSceneOptions = {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  actors: OfficeActor[];
  labels: Map<OfficeActorId, AgentLabels>;
  landmarks: Map<LandmarkId, HTMLElement>;
  lockedIds: OfficeActorId[]; // 보이기만 하고 눌리지 않는 사람
  reducedMotion: boolean;
  onStatus: (id: OfficeActorId, status: AgentStatus) => void;
  onSelect: (id: OfficeActorId | null) => void; // 빈 곳을 누르면 null
  onTable: () => void; // 가운데 테이블을 누름
};

export type OfficeScene = {
  setHovered: (id: OfficeActorId | null) => void;
  setSelected: (id: OfficeActorId | null) => void;
  dispose: () => void;
};

const CHAIR_PUSH = 0.42; // 일어날 때 의자가 뒤로 밀리는 거리
const LABEL_GAP = 4;
const FRAME_MARGIN = 1.04; // 사무실 둘레 여백
// 카메라는 (+x, +z) 모서리 쪽 위에서 비스듬히(약 30도) 내려다본다.
const CAMERA_DIRECTION = new THREE.Vector3(1, 0.82, 1).normalize();
const CAMERA_TARGET = new THREE.Vector3(0, 0.4, 0);

type LabelBox = { left: number; top: number; width: number; height: number };
type Actor = {
  machine: AgentMachine;
  character: OfficeCharacter;
  labels: AgentLabels;
  status: string;
  labelTops: (number | undefined)[]; // 지금 화면에 보이는 말풍선·이름표의 세로 위치
};

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return (
    a.left < b.left + b.width + LABEL_GAP &&
    b.left < a.left + a.width + LABEL_GAP &&
    a.top < b.top + b.height + LABEL_GAP &&
    b.top < a.top + a.height + LABEL_GAP
  );
}

// 3D 사무실을 만들고 매 프레임 움직인다. WebGL을 쓸 수 없으면 오류를 던진다.
export function createOfficeScene(options: OfficeSceneOptions): OfficeScene {
  const { container, canvas, labels, landmarks, lockedIds, reducedMotion, onStatus, onSelect, onTable } = options;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  // 원근감 없는 카메라: 이미지처럼 반듯한 아이소메트릭으로 보인다. 화면 크기에 맞춰 resize()가 범위를 정한다.
  const camera = new THREE.OrthographicCamera(-10, 10, 6, -6, 0.1, 100);
  camera.position.copy(CAMERA_TARGET).addScaledVector(CAMERA_DIRECTION, 40);
  camera.lookAt(CAMERA_TARGET);
  camera.updateMatrixWorld();
  addLights(scene);

  const room = buildRoom();
  scene.add(room.root);

  // 가운데 테이블을 누르기 쉽게 꽃병까지 감싸는 보이지 않는 클릭 영역
  const tableArea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 1.05, 24),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  tableArea.position.set(FURNITURE.meetingTable.x, 0.52, FURNITURE.meetingTable.z);
  scene.add(tableArea);

  const actors: Actor[] = [];
  options.actors.forEach((agent, index) => {
    const agentLabels = labels.get(agent.id);
    if (!agentLabels) return;
    const character = new OfficeCharacter(agent.look);
    scene.add(character.group);
    actors.push({ machine: new AgentMachine(agent, index), character, labels: agentLabels, status: "", labelTops: [] });
  });
  const machines = actors.map((actor) => actor.machine);

  let hovered: OfficeActorId | null = null;
  let selected: OfficeActorId | null = null;
  let width = 0;
  let height = 0;
  let time = 0;
  let last = 0;
  let frame = 0;
  let visible = true;

  function resize(): void {
    width = container.clientWidth;
    height = container.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setSize(width, height, false);
    fitCamera(camera, width / height);
    actors.forEach((actor) => {
      actor.labelTops = [];
    });
    draw(0);
  }

  function draw(delta: number): void {
    time += delta;
    if (delta > 0) {
      machines.forEach((machine) => machine.update(delta, machines.filter((other) => other !== machine)));
      updateConversations(machines);
    }
    actors.forEach((actor) => {
      const { machine, character } = actor;
      character.update(machine, time, delta, hovered === machine.id || selected === machine.id);
      moveChair(machine, delta);
      const status = `${machine.state}|${machine.activity}`;
      if (status !== actor.status) {
        actor.status = status;
        onStatus(machine.id, { state: machine.state, activity: machine.activity });
      }
    });
    renderer.render(scene, camera);
    placeLabels(delta);
  }

  // 앉으면 의자를 책상 쪽으로 당기고, 일어나면 뒤로 민다.
  function moveChair(machine: AgentMachine, delta: number): void {
    const chair = room.chairs.get(machine.id);
    if (!chair) return;
    const { seat, heading } = STATIONS[machine.id];
    const seated = distance(machine.position, seat) < 0.1 ? machine.sitting : 0;
    const push = CHAIR_PUSH * (1 - seated);
    const wantedX = seat.x - Math.sin(heading) * push;
    const wantedZ = seat.z - Math.cos(heading) * push;
    chair.position.x = delta === 0 ? wantedX : THREE.MathUtils.damp(chair.position.x, wantedX, 10, delta);
    chair.position.z = delta === 0 ? wantedZ : THREE.MathUtils.damp(chair.position.z, wantedZ, 10, delta);
  }

  // 3D 위치를 화면 좌표로 바꿔 말풍선과 이름표를 옮긴다. 겹치면 뒤에 있는 것을 위로 민다.
  const point = new THREE.Vector3();
  function toScreen(x: number, y: number, z: number): { x: number; y: number } {
    point.set(x, y, z).project(camera);
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
  }

  // 이름표는 발밑에 늘 보이고, 말풍선은 마우스를 올린 사람만 머리 위에 보인다.
  // 고른 사람의 머리 위 버튼은 자리를 먼저 잡고, 나머지 이름표가 비켜 간다.
  // 겹치면 뒤에 있는 것을 위로 민다. 화면에서 앞쪽은 x + z가 큰 쪽이다.
  function placeLabels(delta: number): void {
    const placed: LabelBox[] = [];
    actors.forEach(({ machine, character, labels: { action } }) => {
      if (!action) return;
      if (selected !== machine.id) {
        action.style.visibility = "hidden";
        return;
      }
      const head = toScreen(machine.position.x, character.headTop, machine.position.z);
      const box = clampBox(action, head.x, head.y - action.offsetHeight - 10);
      placed.push(box);
      action.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px)`;
      action.style.visibility = "visible";
    });
    for (const [id, element] of landmarks) {
      const { x, y, z } = LANDMARKS[id];
      const spot = toScreen(x, y, z);
      const box = avoid(clampBox(element, spot.x, spot.y - element.offsetHeight), placed);
      placed.push(box);
      element.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px)`;
      element.style.visibility = "visible";
    }
    [...actors]
      .sort((a, b) => b.machine.position.x + b.machine.position.z - (a.machine.position.x + a.machine.position.z))
      .forEach((actor) => {
        const { machine, character } = actor;
        const { bubble, tag } = actor.labels;
        const { x, z } = machine.position;
        const head = toScreen(x, character.headTop, z);
        const feet = toScreen(x, 0, z);
        const showBubble = hovered === machine.id && selected !== machine.id;
        const wanted = [
          { element: tag, centerX: feet.x, top: feet.y + 4, shown: true },
          { element: bubble, centerX: head.x, top: head.y - bubble.offsetHeight - 6, shown: showBubble },
        ];
        wanted.forEach(({ element, centerX, top, shown }, index) => {
          if (!shown) {
            element.style.visibility = "hidden";
            actor.labelTops[index] = undefined;
            return;
          }
          const box = avoid(clampBox(element, centerX, top), placed);
          const before = actor.labelTops[index];
          let shownTop = before === undefined || delta === 0 ? box.top : THREE.MathUtils.damp(before, box.top, 14, delta);
          // 부드럽게 옮기는 도중에 다른 이름표와 겹치면 바로 비켜 선다.
          if (placed.some((other) => overlaps({ ...box, top: shownTop }, other))) shownTop = box.top;
          placed.push({ ...box, top: shownTop });
          actor.labelTops[index] = shownTop;
          element.style.transform = `translate(${box.left.toFixed(1)}px, ${shownTop.toFixed(1)}px)`;
          element.style.visibility = "visible";
        });
      });
  }

  function avoid(box: LabelBox, placed: LabelBox[]): LabelBox {
    for (let tries = 0; tries < placed.length; tries += 1) {
      const hit = placed.find((other) => overlaps(box, other));
      if (!hit) break;
      box.top = hit.top - box.height - LABEL_GAP - 0.5;
    }
    return box;
  }

  function clampBox(element: HTMLElement, centerX: number, top: number): LabelBox {
    const box: LabelBox = { left: 0, top: 0, width: element.offsetWidth, height: element.offsetHeight };
    box.left = THREE.MathUtils.clamp(centerX - box.width / 2, 4, Math.max(4, width - box.width - 4));
    box.top = THREE.MathUtils.clamp(top, 4, Math.max(4, height - box.height - 4));
    return box;
  }

  const raycaster = new THREE.Raycaster();
  function targetAt(event: MouseEvent): OfficeActorId | "table" | null {
    const bounds = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects([tableArea, ...actors.map((actor) => actor.character.hitArea)]);
    if (hit?.object === tableArea) return "table";
    return actors.find((actor) => actor.character.hitArea === hit?.object)?.machine.id ?? null;
  }

  function setHovered(id: OfficeActorId | null): void {
    if (hovered === id) return;
    hovered = id;
    if (reducedMotion) draw(0);
  }

  function setSelected(id: OfficeActorId | null): void {
    selected = id;
    machines.forEach((machine) => {
      machine.held = machine.id === id;
    });
    if (reducedMotion) draw(0);
  }

  const isLocked = (target: OfficeActorId | "table" | null) => lockedIds.some((id) => id === target);
  const handleMove = (event: PointerEvent) => {
    const target = targetAt(event);
    canvas.style.cursor = isLocked(target) ? "not-allowed" : target ? "pointer" : "default";
    setHovered(target === "table" ? null : target);
  };
  const handleLeave = () => setHovered(null);
  const handleClick = (event: MouseEvent) => {
    const target = targetAt(event);
    if (isLocked(target)) return;
    if (target === "table") onTable();
    else onSelect(target);
  };
  canvas.addEventListener("pointermove", handleMove);
  canvas.addEventListener("pointerleave", handleLeave);
  canvas.addEventListener("click", handleClick);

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
    setSelected,
    dispose: () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener("pointermove", handleMove);
      canvas.removeEventListener("pointerleave", handleLeave);
      canvas.removeEventListener("click", handleClick);
      disposeScene(scene);
      renderer.dispose();
    },
  };
}

// 사무실 모서리와 벽 윗부분이 모두 화면에 들어오도록 카메라 범위를 맞춘다.
const FRAME_POINTS = (() => {
  const edge = ROOM.max + 0.25;
  const points: THREE.Vector3[] = [];
  for (const x of [-edge, edge]) for (const z of [-edge, edge]) points.push(new THREE.Vector3(x, -0.32, z));
  for (const [x, z] of [[-edge, -edge], [edge, -edge], [-edge, edge]]) points.push(new THREE.Vector3(x, ROOM.wallHeight + 0.1, z));
  return points;
})();

function fitCamera(camera: THREE.OrthographicCamera, aspect: number): void {
  const local = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of FRAME_POINTS) {
    local.copy(point).applyMatrix4(camera.matrixWorldInverse);
    minX = Math.min(minX, local.x);
    maxX = Math.max(maxX, local.x);
    minY = Math.min(minY, local.y);
    maxY = Math.max(maxY, local.y);
  }
  let frameWidth = (maxX - minX) * FRAME_MARGIN;
  let frameHeight = (maxY - minY) * FRAME_MARGIN;
  if (frameWidth / frameHeight > aspect) frameHeight = frameWidth / aspect;
  else frameWidth = frameHeight * aspect;
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  camera.left = centerX - frameWidth / 2;
  camera.right = centerX + frameWidth / 2;
  camera.top = centerY + frameHeight / 2;
  camera.bottom = centerY - frameHeight / 2;
  camera.updateProjectionMatrix();
}

function addLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight("#fff8ec", "#b39a80", 1.9));
  const sun = new THREE.DirectionalLight("#fff1dc", 2.1);
  sun.position.set(-6, 12, 7);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  const reach = ROOM.max + 4;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 40 });
  const fill = new THREE.DirectionalLight("#dfe9ff", 0.7);
  fill.position.set(8, 6, 8);
  scene.add(sun, sun.target, fill);
}

function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.DirectionalLight) object.dispose();
    if (!(object instanceof THREE.Mesh)) return;
    const mesh: THREE.Mesh = object;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial) material.map?.dispose();
      material.dispose();
    });
  });
}
