import * as THREE from "three";

// 그림 파일 없이 캔버스에 직접 그려서 쓰는 무늬들
function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function speckle(context: CanvasRenderingContext2D, size: number, count: number, colors: string[], maxDot: number): void {
  for (let index = 0; index < count; index += 1) {
    context.fillStyle = colors[index % colors.length];
    const dot = 0.6 + Math.random() * maxDot;
    context.fillRect(Math.random() * size, Math.random() * size, dot, dot);
  }
}

function softSpot(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, edge: string): void {
  const spot = context.createRadialGradient(x, y, 0, x, y, radius);
  spot.addColorStop(0, color);
  spot.addColorStop(1, edge);
  context.fillStyle = spot;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function repeating(texture: THREE.CanvasTexture, x: number, y: number): THREE.CanvasTexture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
}

// 주황빛 나무 마루. 한 장이 가로 2m × 세로 2m이다.
export function floorTexture(size: number): THREE.CanvasTexture {
  const texture = canvasTexture(256, 256, (context) => {
    const colors = ["#e8a95f", "#e3a157", "#eeb36a", "#dc9a50"];
    for (let row = 0; row < 8; row += 1) {
      let x = row % 2 ? -64 : 0;
      for (let plank = 0; x < 256; plank += 1) {
        const length = 96 + ((row * 3 + plank * 5) % 4) * 24;
        context.fillStyle = colors[(row + plank) % colors.length];
        context.fillRect(x, row * 32, length, 32);
        context.fillStyle = "rgba(120,60,20,0.35)";
        context.fillRect(x, row * 32, 2, 32);
        x += length;
      }
      context.fillStyle = "rgba(120,60,20,0.3)";
      context.fillRect(0, row * 32 + 30, 256, 2);
    }
    context.globalAlpha = 0.12;
    speckle(context, 256, 1800, ["#b8763a", "#f6c88a"], 1.6);
  });
  return repeating(texture, size / 2, size / 2);
}

// 회색 바닥 타일. 한 칸이 0.7m다.
export function tileTexture(width: number, depth: number): THREE.CanvasTexture {
  const texture = canvasTexture(128, 128, (context) => {
    context.fillStyle = "#cdd5de";
    context.fillRect(0, 0, 128, 128);
    context.fillStyle = "#dfe5ec";
    context.fillRect(4, 4, 56, 56);
    context.fillRect(68, 68, 56, 56);
    context.fillStyle = "#a9b4c1";
    context.fillRect(0, 62, 128, 4);
    context.fillRect(62, 0, 4, 128);
  });
  return repeating(texture, width / 1.4, depth / 1.4);
}

// 단색 카펫 (잔무늬만 넣는다)
export function fabricTexture(base: string, light: string, dark: string, width: number, depth: number): THREE.CanvasTexture {
  const texture = canvasTexture(256, 256, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 256, 256);
    speckle(context, 256, 7000, [light, dark], 1.8);
  });
  return repeating(texture, width / 2, depth / 2);
}

export function woodTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 256, (context) => {
    context.fillStyle = "#c48a55";
    context.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      context.strokeStyle = y % 6 === 0 ? "#a9713f" : "#d09a66";
      context.globalAlpha = 0.18 + Math.random() * 0.25;
      context.lineWidth = 0.8 + Math.random() * 1.4;
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(170, y + Math.random() * 8 - 4, 340, y + Math.random() * 8 - 4, 512, y + Math.random() * 4 - 2);
      context.stroke();
    }
  });
}

export function landscapeTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 384, (context) => {
    const sky = context.createLinearGradient(0, 0, 0, 210);
    sky.addColorStop(0, "#1f63c4");
    sky.addColorStop(1, "#b9defa");
    context.fillStyle = sky;
    context.fillRect(0, 0, 512, 210);
    for (let index = 0; index < 34; index += 1) {
      const y = 30 + Math.random() * 130;
      softSpot(context, Math.random() * 512, y, 18 + Math.random() * 42, "rgba(255,255,255,0.75)", "rgba(255,255,255,0)");
    }
    const field = context.createLinearGradient(0, 200, 0, 384);
    field.addColorStop(0, "#8fc63f");
    field.addColorStop(1, "#2f7d1f");
    context.fillStyle = "#3f7a35";
    context.fillRect(0, 196, 512, 12);
    context.fillStyle = field;
    context.fillRect(0, 205, 512, 179);
    context.strokeStyle = "rgba(210,240,120,0.4)";
    context.lineWidth = 3;
    for (let x = -600; x <= 1100; x += 70) {
      context.beginPath();
      context.moveTo(256 + (x - 256) * 0.12, 206);
      context.lineTo(x, 384);
      context.stroke();
    }
  });
}

// 꽃 그림 (갤러리 액자)
export function flowerTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 320, (context) => {
    context.fillStyle = "#f3ead8";
    context.fillRect(0, 0, 256, 320);
    context.fillStyle = "#4f8a3c";
    context.fillRect(124, 150, 8, 140);
    context.fillRect(92, 190, 40, 7);
    const petals = ["#e86f8f", "#f2a3b8", "#f7c948"];
    [
      [128, 120, 46],
      [80, 170, 30],
      [176, 180, 28],
    ].forEach(([x, y, radius], index) => {
      context.fillStyle = petals[index % petals.length];
      for (let petal = 0; petal < 6; petal += 1) {
        const angle = (petal / 6) * Math.PI * 2;
        context.beginPath();
        context.arc(x + Math.cos(angle) * radius * 0.6, y + Math.sin(angle) * radius * 0.6, radius * 0.45, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = "#f7c948";
      context.beginPath();
      context.arc(x, y, radius * 0.3, 0, Math.PI * 2);
      context.fill();
    });
    context.fillStyle = "#8a5a3a";
    context.fillRect(80, 280, 96, 30);
  });
}

export type ScreenKind = "mail" | "planning" | "document" | "chart" | "game" | "design";

const SCREEN_COLORS: Record<ScreenKind, [string, string]> = {
  mail: ["#2b1a6b", "#d9569b"],
  planning: ["#123a7a", "#3fa3e8"],
  document: ["#253047", "#3b4a68"],
  chart: ["#10233f", "#1c4668"],
  game: ["#1b1440", "#3a1f6b"],
  design: ["#eef1f6", "#dfe6f1"],
};

export function screenTexture(kind: ScreenKind): THREE.CanvasTexture {
  return canvasTexture(320, 200, (context) => {
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      context.fillStyle = color;
      context.fillRect(x, y, w, h);
    };
    const back = context.createLinearGradient(0, 0, 320, 200);
    back.addColorStop(0, SCREEN_COLORS[kind][0]);
    back.addColorStop(1, SCREEN_COLORS[kind][1]);
    context.fillStyle = back;
    context.fillRect(0, 0, 320, 200);
    if (kind === "mail") {
      // 메일함: 왼쪽 폴더, 오른쪽 목록
      rect("rgba(255,255,255,0.93)", 52, 28, 216, 144);
      rect("#3f86c6", 52, 28, 216, 16);
      rect("#dfe6f1", 52, 44, 52, 128);
      for (let row = 0; row < 7; row += 1) {
        rect(row === 1 ? "#cfe2f8" : "#eef1f6", 110, 50 + row * 17, 152, 13);
        rect("#8b97ab", 115, 55 + row * 17, 60 + ((row * 37) % 70), 3);
      }
    } else if (kind === "planning") {
      rect("rgba(255,255,255,0.92)", 30, 26, 124, 148);
      rect("rgba(255,255,255,0.92)", 166, 26, 124, 68);
      rect("rgba(255,255,255,0.92)", 166, 106, 124, 68);
      ["#ee7f78", "#ffd166", "#5ec9a4", "#7fa8f0"].forEach((color, index) => rect(color, 42, 42 + index * 31, 100, 20));
      rect("#ee7f78", 178, 40, 42, 40);
      rect("#7fa8f0", 178, 120, 100, 10);
      rect("#7fa8f0", 178, 140, 70, 10);
    } else if (kind === "document") {
      rect("#fbfbf8", 70, 16, 180, 184);
      for (let row = 0; row < 10; row += 1) {
        rect(row === 3 || row === 6 ? "#e9776f" : "#a4acba", 88, 34 + row * 16, 90 + ((row * 41) % 56), 5);
      }
    } else if (kind === "game") {
      // 게임 화면: 하늘, 땅, 캐릭터와 점수
      rect("#3fa3e8", 0, 0, 320, 120);
      rect("#4f9a3c", 0, 120, 320, 80);
      rect("#8a5a3a", 0, 150, 320, 50);
      rect("#ffd166", 140, 92, 24, 28);
      rect("#ee7f78", 220, 100, 30, 20);
      rect("rgba(255,255,255,0.85)", 12, 10, 90, 14);
    } else if (kind === "design") {
      // 디자인 도구: 왼쪽 도구 막대, 가운데 도형, 오른쪽 색 견본
      rect("#2b3040", 0, 0, 28, 200);
      rect("#ffffff", 50, 24, 190, 152);
      rect("#ee7f78", 80, 50, 70, 70);
      rect("#7fa8f0", 130, 90, 80, 60);
      ["#ffd166", "#5ec9a4", "#ee7f78", "#7fa8f0"].forEach((color, index) => rect(color, 262, 30 + index * 36, 40, 26));
    } else {
      [40, 72, 58, 96, 84, 122].forEach((height, index) => {
        rect(index === 5 ? "#ffd166" : "#5ec9a4", 40 + index * 42, 172 - height, 26, height);
      });
      rect("rgba(255,255,255,0.5)", 30, 174, 262, 3);
    }
  });
}
