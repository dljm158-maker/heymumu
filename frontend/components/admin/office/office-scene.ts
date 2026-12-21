import * as THREE from "three";
import { AGENTS } from "@/lib/agents.config";
import type { AgentId } from "@/lib/agents.config";
import { AgentMachine, updateConversations } from "@/components/admin/office/agent-machine";
import type { AgentStatus } from "@/components/admin/office/agent-machine";
import { OfficeCharacter } from "@/components/admin/office/office-character";
import { DESK_CLUSTER, DESKS, distance, ROOM } from "@/components/admin/office/office-layout";
import { buildRoom } from "@/components/admin/office/office-room";

export type AgentLabels = { bubble: HTMLElement; tag: HTMLElement };

export type OfficeSceneOptions = {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  labels: Map<AgentId, AgentLabels>;
  reducedMotion: boolean;
  onStatus: (id: AgentId, status: AgentStatus) => void;
  onSelect: (id: AgentId) => void;
};

export type OfficeScene = {
  setHovered: (id: AgentId | null) => void;
  dispose: () => void;
};

const HORIZONTAL_FOV = 50;
const CHAIR_PUSH = 0.42; // 일어날 때 의자가 뒤로 밀리는 거리
const LABEL_GAP = 4;

type LabelBox = { left: number; top: number; width: number; height: number };
type Actor = {
  machine: AgentMachine;
  character: OfficeCharacter;
  labels: AgentLabels;
  status: string;
  labelTops: number[]; // 지금 화면에 보이는 말풍선·이름표의 세로 위치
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
  const { container, canvas, labels, reducedMotion, onStatus, onSelect } = options;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 16 / 9, 0.1, 60);
  camera.position.set(0.7, 6.7, 10.5);
  camera.lookAt(-0.05, 0.4, -0.1);
  addLights(scene);

  const room = buildRoom();
  scene.add(room.root);

  const actors: Actor[] = [];
  AGENTS.forEach((agent, index) => {
    const agentLabels = labels.get(agent.id);
    if (!agentLabels) return;
    const character = new OfficeCharacter(agent.look);
    scene.add(character.group);
    actors.push({ machine: new AgentMachine(agent, index), character, labels: agentLabels, status: "", labelTops: [] });
  });
  const machines = actors.map((actor) => actor.machine);

  let hovered: AgentId | null = null;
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
    camera.aspect = width / height;
    // 화면이 좁아져도 사무실 좌우가 잘리지 않게 가로 시야각을 고정한다.
    const half = Math.tan(THREE.MathUtils.degToRad(HORIZONTAL_FOV / 2));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / camera.aspect));
    camera.updateProjectionMatrix();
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
      character.update(machine, time, delta, hovered === machine.id);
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
    const { desk } = machine.agent;
    const { seat, heading } = DESKS[desk];
    const chair = room.chairs.get(desk);
    if (!chair) return;
    const seated = distance(machine.position, seat) < 0.1 ? machine.sitting : 0;
    const wanted = seat.z - Math.cos(heading) * CHAIR_PUSH * (1 - seated);
    chair.position.z = delta === 0 ? wanted : THREE.MathUtils.damp(chair.position.z, wanted, 10, delta);
  }

  // 3D 위치를 화면 좌표로 바꿔 말풍선과 이름표를 옮긴다. 겹치면 뒤에 있는 것을 위로 민다.
  const point = new THREE.Vector3();
  function toScreen(x: number, y: number, z: number): { x: number; y: number } {
    point.set(x, y, z).project(camera);
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
  }

  function placeLabels(delta: number): void {
    const placed: LabelBox[] = [];
    [...actors]
      .sort((a, b) => b.machine.position.z - a.machine.position.z)
      .forEach((actor) => {
        const { machine, character } = actor;
        const { bubble, tag } = actor.labels;
        const { x, z } = machine.position;
        const head = toScreen(x, character.headTop, z);
        const feet = toScreen(x, 0, z + 0.3);
        // 책상 뒤에 있으면 발밑이 책상에 가려지므로 이름표를 말풍선 위에 둔다.
        const behindDesk = z < DESK_CLUSTER.z && Math.abs(x - DESK_CLUSTER.x) < DESK_CLUSTER.deskWidth + 0.4;
        const bubbleTop = head.y - bubble.offsetHeight - 8;
        const wanted = [
          { element: bubble, centerX: head.x, top: bubbleTop },
          { element: tag, centerX: feet.x, top: behindDesk ? bubbleTop - tag.offsetHeight - LABEL_GAP : feet.y + 6 },
        ];
        wanted.forEach(({ element, centerX, top }, index) => {
          const box: LabelBox = { left: 0, top: 0, width: element.offsetWidth, height: element.offsetHeight };
          box.left = THREE.MathUtils.clamp(centerX - box.width / 2, 4, Math.max(4, width - box.width - 4));
          box.top = THREE.MathUtils.clamp(top, 4, Math.max(4, height - box.height - 4));
          for (let tries = 0; tries < placed.length; tries += 1) {
            const hit = placed.find((other) => overlaps(box, other));
            if (!hit) break;
            box.top = hit.top - box.height - LABEL_GAP - 0.5;
          }
          placed.push(box);
          const before = actor.labelTops[index];
          const shownTop = before === undefined || delta === 0 ? box.top : THREE.MathUtils.damp(before, box.top, 14, delta);
          actor.labelTops[index] = shownTop;
          element.style.transform = `translate(${box.left.toFixed(1)}px, ${shownTop.toFixed(1)}px)`;
          element.style.visibility = "visible";
        });
      });
  }

  const raycaster = new THREE.Raycaster();
  function agentAt(event: MouseEvent): AgentId | null {
    const bounds = canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    raycaster.setFromCamera(pointer, camera);
    const [hit] = raycaster.intersectObjects(actors.map((actor) => actor.character.hitArea));
    return actors.find((actor) => actor.character.hitArea === hit?.object)?.machine.id ?? null;
  }

  function setHovered(id: AgentId | null): void {
    if (hovered === id) return;
    hovered = id;
    canvas.style.cursor = id ? "pointer" : "default";
    if (reducedMotion) draw(0);
  }

  const handleMove = (event: PointerEvent) => setHovered(agentAt(event));
  const handleLeave = () => setHovered(null);
  const handleClick = (event: MouseEvent) => {
    const id = agentAt(event);
    if (id) onSelect(id);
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

function addLights(scene: THREE.Scene): void {
  scene.add(new THREE.HemisphereLight("#eef4ff", "#5c5a58", 1.5));
  const sun = new THREE.DirectionalLight("#fff1dc", 2.6);
  sun.position.set(-4.5, 8.5, 5.5);
  sun.target.position.set(0, 0, -0.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: ROOM.minX - 2, right: ROOM.maxX + 2, top: 6, bottom: -6, near: 1, far: 24 });
  const fill = new THREE.DirectionalLight("#cfe0ff", 0.6);
  fill.position.set(6, 5, 6);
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
