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

export function carpetTexture(): THREE.CanvasTexture {
  const texture = canvasTexture(512, 512, (context) => {
    context.fillStyle = "#5a5c60";
    context.fillRect(0, 0, 512, 512);
    speckle(context, 512, 26000, ["#4a4c50", "#6b6d72", "#525459", "#777a80", "#434549"], 3);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 3.4);
  return texture;
}

export function concreteTexture(base: string, light: string, dark: string): THREE.CanvasTexture {
  return canvasTexture(512, 256, (context) => {
    context.fillStyle = base;
    context.fillRect(0, 0, 512, 256);
    context.globalAlpha = 0.16;
    for (let index = 0; index < 90; index += 1) {
      const color = index % 2 ? light : dark;
      softSpot(context, Math.random() * 512, Math.random() * 256, 20 + Math.random() * 60, color, `${color}00`);
    }
    context.globalAlpha = 0.25;
    speckle(context, 512, 2500, [light, dark], 1.4);
  });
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

export function posterTexture(): THREE.CanvasTexture {
  return canvasTexture(320, 448, (context) => {
    context.fillStyle = "#f6f6f3";
    context.fillRect(0, 0, 320, 448);
    context.fillStyle = "#17181c";
    context.textAlign = "center";
    const lines: [string, number, number][] = [
      ["THE WAY TO", 34, 92],
      ["GREAT", 78, 168],
      ["WORK", 78, 240],
      ["IS TO", 34, 288],
      ["LOVE", 96, 372],
      ["WHAT YOU DO", 34, 416],
    ];
    lines.forEach(([text, size, y]) => {
      context.font = `900 ${size}px Arial, sans-serif`;
      context.fillText(text, 160, y);
    });
  });
}

export type ScreenKind = "mail" | "planning" | "document" | "chart";

const SCREEN_COLORS: Record<ScreenKind, [string, string]> = {
  mail: ["#2b1a6b", "#d9569b"],
  planning: ["#123a7a", "#3fa3e8"],
  document: ["#253047", "#3b4a68"],
  chart: ["#10233f", "#1c4668"],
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
    } else {
      [40, 72, 58, 96, 84, 122].forEach((height, index) => {
        rect(index === 5 ? "#ffd166" : "#5ec9a4", 40 + index * 42, 172 - height, 26, height);
      });
      rect("rgba(255,255,255,0.5)", 30, 174, 262, 3);
    }
  });
}
