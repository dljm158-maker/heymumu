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


# POST /auth/first-visit, /auth/forgot-password 요청
class EmailLinkRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


# 명단에 있든 없든 같은 응답을 준다. (누가 명단에 있는지 알아낼 수 없게)
class EmailLinkResult(BaseModel):
    accepted: bool


# POST /auth/email/confirm 요청: 인증 메일 링크의 1회용 값
class EmailConfirmRequest(BaseModel):
    token_hash: str = Field(min_length=10, max_length=500)
    type: str = Field(pattern=r"^(magiclink|recovery)$")


class EmailConfirmResult(BaseModel):
    authenticated: bool
