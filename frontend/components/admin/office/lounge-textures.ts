import type * as THREE from "three";
import { canvasTexture } from "@/components/admin/office/office-textures";

const BRIGHT = ["#e4574f", "#f2a23a", "#f6cf4a", "#4fae72", "#3f86dd", "#8a5fd0", "#ef7fa5"];

// 자판기 앞면. 유리 안에 음료나 과자가 줄지어 있다.
export function vendingTexture(kind: "drink" | "snack"): THREE.CanvasTexture {
  const drink = kind === "drink";
  return canvasTexture(256, 448, (context) => {
    context.fillStyle = drink ? "#e9ecef" : "#2c2f36";
    context.fillRect(0, 0, 256, 448);
    context.fillStyle = drink ? "#d7f0fb" : "#fff0d2";
    context.fillRect(14, 16, 172, 316);
    for (let row = 0; row < 5; row += 1) {
      const y = 24 + row * 61;
      for (let column = 0; column < (drink ? 7 : 5); column += 1) {
        const width = drink ? 17 : 27;
        const x = 21 + column * (drink ? 23 : 32);
        context.fillStyle = BRIGHT[(row * 3 + column) % BRIGHT.length];
        context.beginPath();
        context.roundRect(x, y + 8, width, 40, drink ? 6 : 3);
        context.fill();
        context.fillStyle = "rgba(255,255,255,0.65)";
        context.fillRect(x + 4, y + 20, width - 8, 10);
      }
      context.fillStyle = "#8d96a1";
      context.fillRect(14, y + 50, 172, 5);
    }
    // 오른쪽 버튼판과 아래 배출구
    context.fillStyle = "#14161c";
    context.fillRect(200, 30, 42, 60);
    context.fillStyle = "#7fe0ff";
    context.fillRect(206, 38, 30, 18);
    for (let index = 0; index < 9; index += 1) {
      context.fillStyle = "#aeb6c1";
      context.fillRect(204 + (index % 3) * 13, 104 + Math.floor(index / 3) * 14, 9, 9);
    }
    context.fillStyle = "#14161c";
    context.beginPath();
    context.roundRect(30, 360, 140, 56, 8);
    context.fill();
  });
}

export function menuTexture(): THREE.CanvasTexture {
  return canvasTexture(384, 288, (context) => {
    context.fillStyle = "#2a2826";
    context.fillRect(0, 0, 384, 288);
    context.fillStyle = "#f4efe2";
    context.textAlign = "center";
    context.font = "700 40px Georgia, serif";
    context.fillText("CAFE MENU", 192, 54);
    for (let row = 0; row < 7; row += 1) {
      for (const x of [34, 208]) {
        context.fillRect(x, 88 + row * 27, 64 + ((row * 23 + x) % 40), 6);
        context.fillRect(x + 120, 88 + row * 27, 22, 6);
      }
    }
  });
}

// 벽에 거는 추상화 세 가지
export function artPrintTexture(variant: number): THREE.CanvasTexture {
  return canvasTexture(192, 256, (context) => {
    context.fillStyle = "#fbf6ea";
    context.fillRect(0, 0, 192, 256);
    const colors = [
      ["#f0a35c", "#4f9c93", "#f5d9a6"],
      ["#e8806a", "#f2c14e", "#6fa7b8"],
      ["#f2b45a", "#d9705c", "#8fc0b4"],
    ][variant % 3];
    context.fillStyle = colors[0];
    context.beginPath();
    context.arc(112, 88, 40, 0, Math.PI * 2);
    context.fill();
    colors.slice(1).forEach((color, index) => {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(22, 236);
      context.lineTo(22, 172 + index * 26);
      context.quadraticCurveTo(80, 110 + index * 46, 170, 178 + index * 22);
      context.lineTo(170, 236);
      context.fill();
    });
  });
}

export function posterTexture(): THREE.CanvasTexture {
  return canvasTexture(192, 256, (context) => {
    context.fillStyle = "#27305a";
    context.fillRect(0, 0, 192, 256);
    for (let row = 0; row < 7; row += 1) {
      for (let column = 0; column < 5; column += 1) {
        context.fillStyle = BRIGHT[(row * 2 + column * 3) % BRIGHT.length];
        context.fillRect(16 + column * 33, 18 + row * 32, 26, 25);
      }
    }
  });
}

// 오락기 화면(arcade)과 TV 화면(tv)
export function gameTexture(kind: "arcade" | "tv"): THREE.CanvasTexture {
  return canvasTexture(320, 200, (context) => {
    const sky = context.createLinearGradient(0, 0, 0, 200);
    sky.addColorStop(0, kind === "tv" ? "#25407a" : "#0b1030");
    sky.addColorStop(1, kind === "tv" ? "#7fb6e8" : "#1d1050");
    context.fillStyle = sky;
    context.fillRect(0, 0, 320, 200);
    if (kind === "arcade") {
      for (let index = 0; index < 18; index += 1) {
        context.fillStyle = ["#5fe08a", "#ff7fb0", "#ffe066"][Math.floor(index / 6)];
        context.fillRect(60 + (index % 6) * 36, 34 + Math.floor(index / 6) * 30, 20, 14);
      }
      context.fillStyle = "#7fe0ff";
      context.fillRect(146, 164, 32, 12);
      context.fillRect(158, 152, 8, 12);
      return;
    }
    context.fillStyle = "#4f9c4a";
    context.fillRect(0, 158, 320, 42);
    context.fillStyle = "#c98a4a";
    [[50, 120], [82, 120], [190, 96], [222, 96], [254, 96]].forEach(([x, y]) => context.fillRect(x, y, 28, 18));
    context.fillStyle = "#f6cf4a";
    [[64, 98], [204, 74], [236, 74]].forEach(([x, y]) => context.fillRect(x, y, 10, 14));
    context.fillStyle = "#e4574f";
    context.fillRect(130, 128, 20, 30);
  });
}

export function clockTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (context) => {
    context.fillStyle = "#fdfbf5";
    context.fillRect(0, 0, 128, 128);
    context.strokeStyle = "#2a2826";
    context.lineCap = "round";
    for (let hour = 0; hour < 12; hour += 1) {
      const angle = (hour / 12) * Math.PI * 2;
      context.lineWidth = hour % 3 ? 2 : 5;
      context.beginPath();
      context.moveTo(64 + Math.cos(angle) * 46, 64 + Math.sin(angle) * 46);
      context.lineTo(64 + Math.cos(angle) * 54, 64 + Math.sin(angle) * 54);
      context.stroke();
    }
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(40, 50);
    context.lineTo(64, 64);
    context.lineTo(88, 32);
    context.stroke();
  });
}
