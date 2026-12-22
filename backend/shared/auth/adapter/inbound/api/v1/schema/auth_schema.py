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


# POST /auth/signup 요청 (방문자 회원가입)
class SignupRequest(BaseModel):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=72)


class SignupResult(BaseModel):
    confirmation_required: bool  # True면 메일의 확인 링크를 눌러야 로그인할 수 있다


# GET /auth/me 응답: 로그인한 사람(구글 관리자 또는 방문자)의 공개 정보만 돌려준다. (토큰은 넣지 않는다)
class GoogleUser(BaseModel):
    name: str
    email: str
    picture: str | None = None
    is_admin: bool = False
    # Supabase가 메일 인증을 마쳤는지. 관리자 판단에만 쓰고 응답에는 넣지 않는다.
    email_verified: bool = Field(default=False, exclude=True)
