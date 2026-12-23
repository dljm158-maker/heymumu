import type * as THREE from "three";
import { canvasTexture } from "@/components/admin/office/office-textures";

// 사무실 벽과 모니터에 붙는 그림. 그림 파일 없이 캔버스에 직접 그린다.
export type ArtKind =
  | "code"
  | "blueprint"
  | "plan"
  | "bars"
  | "network"
  | "analytics"
  | "whiteboard"
  | "ui"
  | "shapes"
  | "palette"
  | "corkboard"
  | "tables"
  | "schema"
  | "terminal";

type Pen = {
  context: CanvasRenderingContext2D;
  rect: (color: string, x: number, y: number, w: number, h: number) => void;
  dot: (color: string, x: number, y: number, radius: number) => void;
  line: (color: string, width: number, ...points: [number, number][]) => void;
  frame: (color: string, width: number, x: number, y: number, w: number, h: number) => void;
};

const BRIGHT = ["#ef6f7f", "#f6a04d", "#f7c948", "#3fb59a", "#5b8def", "#9a72e0"];

function network({ line, dot }: Pen, layers: number[], left: number, right: number, height: number, link: string): void {
  const node = (layer: number, index: number): [number, number] => [
    left + ((right - left) * layer) / (layers.length - 1),
    (height * (index + 1)) / (layers[layer] + 1),
  ];
  layers.slice(1).forEach((count, layer) => {
    for (let from = 0; from < layers[layer]; from += 1) for (let to = 0; to < count; to += 1) line(link, 1.5, node(layer, from), node(layer + 1, to));
  });
  layers.forEach((count, layer) => {
    for (let index = 0; index < count; index += 1) dot(BRIGHT[(layer * 2 + index) % BRIGHT.length], ...node(layer, index), 9);
  });
}

function floorPlan({ frame, line, context }: Pen, ink: string): void {
  frame(ink, 4, 40, 30, 240, 140);
  line(ink, 3, [140, 30], [140, 110], [40, 110]);
  line(ink, 3, [200, 170], [200, 90], [280, 90]);
  frame(ink, 1.5, 60, 50, 50, 34);
  frame(ink, 1.5, 220, 110, 40, 40);
  context.strokeStyle = ink;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(140, 110, 34, 0, Math.PI / 2);
  context.stroke();
}

// 모든 그림은 320 x 200 좌표로 그린다.
const DRAW: Record<ArtKind, (pen: Pen) => void> = {
  code: ({ rect }) => {
    rect("#141b2b", 0, 0, 320, 200);
    rect("#1d2740", 0, 0, 46, 200);
    const colors = ["#6cb6ff", "#f2a65a", "#7ee0b8", "#c9a2ff", "#dfe6f1"];
    for (let row = 0; row < 14; row += 1) {
      let x = 60 + ((row * 5) % 4) * 14;
      for (let word = 0; word < 2 + (row % 3); word += 1) {
        const width = 20 + ((row * 17 + word * 29) % 46);
        rect(colors[(row + word * 2) % colors.length], x, 12 + row * 13, width, 5);
        x += width + 8;
      }
    }
  },
  blueprint: (pen) => {
    pen.rect("#fdfdfb", 0, 0, 320, 200);
    for (let x = 0; x <= 320; x += 20) pen.line("#e1e8f0", 1, [x, 0], [x, 200]);
    for (let y = 0; y <= 200; y += 20) pen.line("#e1e8f0", 1, [0, y], [320, y]);
    floorPlan(pen, "#4a5a72");
  },
  plan: (pen) => {
    pen.rect("#eef3f8", 0, 0, 320, 200);
    pen.rect("#27364f", 0, 0, 320, 14);
    floorPlan(pen, "#3c5f92");
  },
  bars: ({ rect, line }) => {
    rect("#fbfcfe", 0, 0, 320, 200);
    [70, 100, 84, 140, 120].forEach((height, index) => rect(BRIGHT[(index + 3) % 6], 48 + index * 48, 172 - height, 32, height));
    line("#8b97ab", 3, [32, 20], [32, 174], [296, 174]);
  },
  network: (pen) => {
    pen.rect("#fdfdfb", 0, 0, 320, 200);
    network(pen, [3, 5, 5, 2], 40, 280, 200, "#a9b4c6");
  },
  analytics: (pen) => {
    pen.rect("#101d3d", 0, 0, 320, 200);
    network(pen, [2, 4, 3], 30, 140, 170, "#2f5f9c");
    [40, 64, 52, 88, 110].forEach((height, index) => pen.rect(BRIGHT[(index + 2) % 6], 182 + index * 25, 150 - height, 16, height));
    pen.line("#4fc3f7", 3, [20, 186], [80, 176], [140, 182], [200, 168], [300, 174]);
  },
  whiteboard: ({ rect, frame, line, dot }) => {
    rect("#fbfcfd", 0, 0, 320, 200);
    frame("#ef6f7f", 4, 30, 30, 56, 30);
    frame("#5b8def", 4, 122, 24, 60, 32);
    frame("#3fb59a", 4, 220, 40, 60, 32);
    frame("#f6a04d", 4, 60, 110, 60, 32);
    line("#5c6b7a", 3, [86, 45], [122, 40]);
    line("#5c6b7a", 3, [182, 42], [220, 54]);
    line("#5c6b7a", 3, [150, 56], [92, 110]);
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const x = 220 + Math.cos(angle) * 42;
      const y = 136 + Math.sin(angle) * 36;
      line("#5b8def", 2.5, [220, 136], [x, y]);
      dot("#9a72e0", x, y, 7);
    }
    dot("#5b8def", 220, 136, 11);
  },
  ui: ({ rect }) => {
    rect("#f7f8fb", 0, 0, 320, 200);
    rect("#2b3040", 0, 0, 320, 18);
    rect("#e4e9f2", 0, 18, 56, 182);
    rect("#ef6f7f", 70, 32, 110, 62);
    rect("#5b8def", 192, 32, 114, 62);
    ["#f7c948", "#3fb59a", "#9a72e0"].forEach((color, index) => rect(color, 70 + index * 80, 108, 70, 44));
    [0, 1].forEach((row) => rect("#c3ccda", 70, 164 + row * 14, 200 - row * 60, 6));
  },
  shapes: ({ rect, dot, context }) => {
    rect("#fffefa", 0, 0, 320, 200);
    dot("#ef7f7a", 105, 100, 52);
    rect("#5b8def", 185, 38, 90, 82);
    context.save();
    context.translate(168, 122);
    context.rotate(-0.25);
    rect("#f7c948", -36, -30, 76, 66);
    context.restore();
  },
  palette: ({ context, dot }) => {
    const back = context.createLinearGradient(0, 0, 320, 200);
    ["#5b8def", "#3fd0b0", "#f7e06a", "#ef6f9f"].forEach((color, index) => back.addColorStop(index / 3, color));
    context.fillStyle = back;
    context.fillRect(0, 0, 320, 200);
    dot("rgba(255,255,255,0.75)", 160, 100, 26);
  },
  corkboard: ({ rect, dot }) => {
    rect("#c99762", 0, 0, 320, 200);
    for (let index = 0; index < 260; index += 1) rect(index % 2 ? "#b9854f" : "#d8aa77", (index * 53) % 320, (index * 97) % 200, 3, 3);
    const note = (color: string, x: number, y: number, w: number, h: number) => {
      rect("rgba(70,40,10,0.25)", x + 3, y + 4, w, h);
      rect(color, x, y, w, h);
      dot("#d23a2e", x + w / 2, y + 4, 4);
    };
    [["#ef6f7f", "#f7c948"], ["#3fb59a", "#f6a04d"], ["#9a72e0", "#5b8def"]].forEach(([top, bottom], index) => {
      note("#fffdf6", 18 + index * 42, 20, 34, 70);
      rect(top, 22 + index * 42, 30, 26, 24);
      rect(bottom, 22 + index * 42, 58, 26, 24);
    });
    note("#fffdf6", 180, 18, 118, 62);
    for (let index = 0; index < 8; index += 1) rect(BRIGHT[index % 6], 190 + (index % 4) * 26, 30 + Math.floor(index / 4) * 22, 20, 16);
    note("#dcecff", 130, 108, 70, 66);
    note("#fffdf6", 216, 104, 84, 58);
    for (let row = 0; row < 3; row += 1) rect("#a4acba", 224, 118 + row * 12, 66 - row * 12, 4);
  },
  tables: ({ rect }) => {
    rect("#17233b", 0, 0, 320, 200);
    for (let row = 0; row < 9; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        rect(row === 0 ? "#4f8fd6" : (row + column) % 4 === 0 ? "#e0a34d" : "#3b5278", 16 + column * 74, 14 + row * 20, 66, 13);
      }
    }
  },
  schema: ({ rect, line }) => {
    rect("#0f1a2e", 0, 0, 320, 200);
    const tables: [string, number, number][] = [["#ef6f7f", 24, 26], ["#4fc3f7", 126, 60], ["#3fd0a0", 226, 22], ["#f7c948", 60, 122], ["#9a72e0", 216, 122]];
    line("#7fb6ff", 3, [92, 50], [126, 84], [226, 48]);
    line("#7fb6ff", 3, [160, 110], [94, 122]);
    line("#7fb6ff", 3, [170, 110], [250, 122]);
    tables.forEach(([color, x, y]) => {
      rect("#22324f", x, y, 68, 50);
      rect(color, x, y, 68, 12);
      [0, 1, 2].forEach((row) => rect("#8fa3c4", x + 7, y + 19 + row * 10, 40 - row * 6, 4));
    });
  },
  terminal: ({ rect }) => {
    rect("#0d2a1c", 0, 0, 320, 200);
    for (let row = 0; row < 10; row += 1) rect("#4fe08a", 20, 16 + row * 18, 90 + ((row * 67) % 170), 7);
  },
};

export function artTexture(kind: ArtKind): THREE.CanvasTexture {
  return canvasTexture(640, 400, (context) => {
    context.scale(2, 2);
    context.lineJoin = "round";
    DRAW[kind]({
      context,
      rect: (color, x, y, w, h) => {
        context.fillStyle = color;
        context.fillRect(x, y, w, h);
      },
      dot: (color, x, y, radius) => {
        context.fillStyle = color;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      },
      line: (color, width, ...points) => {
        context.strokeStyle = color;
        context.lineWidth = width;
        context.beginPath();
        points.forEach(([x, y]) => context.lineTo(x, y));
        context.stroke();
      },
      frame: (color, width, x, y, w, h) => {
        context.strokeStyle = color;
        context.lineWidth = width;
        context.strokeRect(x, y, w, h);
      },
    });
  });
}

const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

// 벽에 쓰인 룸 번호와 이름. chip이면 번호를 어두운 판에 넣어 한 줄로, 아니면 두 줄로 쓴다. (가로:세로 = 5:2)
export function roomLabelTexture(room: number, name: string, chip: boolean): THREE.CanvasTexture {
  return canvasTexture(640, 256, (context) => {
    context.textBaseline = "middle";
    if (chip) {
      context.fillStyle = "#454b61";
      context.beginPath();
      context.roundRect(8, 78, 140, 92, 18);
      context.fill();
      context.textAlign = "center";
      context.fillStyle = "#ffffff";
      context.font = `600 56px ${FONT}`;
      context.fillText(`룸${room}`, 78, 126);
      context.textAlign = "left";
      context.fillStyle = "#17181f";
      context.font = `700 68px ${FONT}`;
      context.fillText(name, 176, 126);
    } else {
      context.textAlign = "center";
      context.fillStyle = "#17181f";
      context.font = `500 74px ${FONT}`;
      context.fillText(`룸${room}`, 320, 72);
      context.font = `700 84px ${FONT}`;
      context.fillText(name, 320, 174);
    }
  });
}

// 네온 불빛 번짐
export function haloTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,255,255,0.8)");
    glow.addColorStop(0.45, "rgba(255,255,255,0.28)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
  });
}
