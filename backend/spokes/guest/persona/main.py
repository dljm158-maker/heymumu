# saju/main.py
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from adapter.inbound.api.v1.router.saju_router import router as saju_router

# 서버의 출입문. Vercel은 이 'app'을 찾아서 실행한다.
app = FastAPI(title="Saju API")


# 서버가 살아 있는지 확인하는 주소 (https://saju.meetmooai.com/)
@app.get("/")
def root():
    return {"service": "saju", "status": "ok"}


# 프론트엔드 연결 설정
FRONTEND_ORIGINS = ["http://127.0.0.1:5173",
        "http://localhost:5173",
        "https://www.meetmooai.com",
        "https://meetmooai.com",
]

app.add_middleware(
    CORSMiddleware,
    # 배포된 프런트 도메인(예: https://xxx.vercel.app)은 CORS_ALLOW_ORIGINS 환경변수에
    # 쉼표로 구분해 추가한다.
    allow_origins=[
        *FRONTEND_ORIGINS,
        *[
            origin.strip().rstrip("/")
            for origin in os.getenv("CORS_ALLOW_ORIGINS", "").split(",")
            if origin.strip()
        ],
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# 사주 API (persona/adapter/inbound/api/v1/router)
app.include_router(saju_router)
