import type { NextConfig } from "next";

// 백엔드(FastAPI) 주소. Next.js 서버만 읽고 브라우저에는 보내지 않는다.
// 배포 환경에서는 NEXT_PUBLIC_API_BASE_URL(또는 Vite 시절의 VITE_API_BASE_URL)로 지정하고,
// 지정하지 않으면 로컬 개발용 주소를 쓴다.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8080"
).replace(/\/+$/, "");

// 사주 서버(persona 폴더, FastAPI) 주소. 개발 모드에서는 내 컴퓨터의 8081을 보고,
// 배포 환경에서는 NEXT_PUBLIC_SAJU_URL을 쓴다.
const SAJU_BASE_URL = (
  (process.env.NODE_ENV !== "development" && process.env.NEXT_PUBLIC_SAJU_URL) ||
  "http://127.0.0.1:8081"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // 브라우저가 보낸 /api/... 요청을 Next.js 서버가 FastAPI로 넘긴다. (예: /api/auth/login → {API_BASE_URL}/auth/login)
  async rewrites() {
    return [
      // 사주 요청만 사주 서버로 보낸다. 아래 /api 전체 규칙보다 먼저 있어야 한다.
      {
        source: "/api/saju/:path*",
        destination: `${SAJU_BASE_URL}/saju/:path*`,
      },
      {
        source: "/api/:path*",
        destination: `${API_BASE_URL}/:path*`,
      },
    ];
  },
  // 개발 모드(next dev)에서만 보이는 Next.js 배지. 왼쪽 아래 사이드바 메일 버튼을 가리지 않게 오른쪽 아래에 둔다.
  devIndicators: {
    position: "bottom-right",
  },
};

export default nextConfig;
