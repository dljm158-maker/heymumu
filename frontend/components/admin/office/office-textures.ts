import * as THREE from "three";

// 그림 파일 없이 캔버스에 직접 그려서 쓰는 무늬들
export function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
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
