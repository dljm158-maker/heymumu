from pydantic import BaseModel, Field


class AuthModel:

    def __init__(self):
        pass


# POST /auth/login 요청 (관리자·방문자 공통)
class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=200)


class LoginResult(BaseModel):
    authenticated: bool
    is_admin: bool  # True면 관리자 메일로 로그인했다 (프론트엔드가 /admin으로 보낸다)


# GET /auth/me 응답: 로그인한 사람(구글 관리자 또는 방문자)의 공개 정보만 돌려준다. (토큰은 넣지 않는다)
class GoogleUser(BaseModel):
    name: str
    email: str
    picture: str | None = None
    is_admin: bool = False
    # 아래는 백엔드 안에서만 쓰고 응답에는 넣지 않는다.
    email_verified: bool = Field(default=False, exclude=True)  # Supabase가 메일 인증을 마쳤는지 (관리자 판단)
    user_id: str = Field(default="", exclude=True)  # Supabase Auth 사용자 id
    password_set: bool = Field(default=False, exclude=True)  # app_metadata.password_set (사용자가 바꿀 수 없음)


# POST /auth/code 요청: 로그인 번호를 받을 메일
class LoginCodeRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


# 명단에 있든 없든 같은 응답을 준다. (누가 명단에 있는지 알아낼 수 없게)
class LoginCodeResult(BaseModel):
    accepted: bool
    code_length: int  # 화면에 보여 줄 번호 칸 수
    resend_after_seconds: int  # '다시 보내기'를 누를 수 있을 때까지 남은 초


# POST /auth/code/verify 요청: 메일로 받은 번호
class LoginCodeVerifyRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    code: str = Field(min_length=1, max_length=20)


class LoginCodeVerifyResult(BaseModel):
    authenticated: bool
