from pydantic import BaseModel, Field


class MemberSchema:

    def __init__(self):
        pass


# GET /members/me: My Page와 팀 공간이 쓰는 내 정보. (메일 주소·로그인 기록은 넣지 않는다)
class MemberProfile(BaseModel):
    name: str
    team: str
    role: str
    is_admin: bool
    password_set: bool
    can_enter_office: bool


# POST /members/me/password
class PasswordChangeRequest(BaseModel):
    password: str = Field(min_length=1, max_length=200)
    password_confirm: str = Field(min_length=1, max_length=200)


class PasswordChangeResult(BaseModel):
    logged_out: bool
