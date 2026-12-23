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
    can_enter_office: bool  # 역할을 고르는 오피스, 사무실, 주소록
    can_enter_lounge: bool  # 공용 라운지


# POST /members/me/password
class PasswordChangeRequest(BaseModel):
    password: str = Field(min_length=1, max_length=200)
    password_confirm: str = Field(min_length=1, max_length=200)


class PasswordChangeResult(BaseModel):
    password_set: bool


# 주소록 한 줄. 이름·이메일·팀·담당 기능만 준다. (last_login_at 등은 넣지 않는다)
class AddressBookEntry(BaseModel):
    id: int
    name: str
    email: str
    team: str
    role: str


# GET /address-book
class AddressBookResult(BaseModel):
    entries: list[AddressBookEntry]
    teams: list[str]  # 팀 필터와 추가·수정 화면의 선택지
    can_edit: bool  # 관리자만 추가·수정·삭제


# POST /address-book, PATCH /address-book/{entry_id} (관리자)
class AddressBookInput(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    email: str = Field(min_length=3, max_length=254, pattern=r"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")
    team: str = Field(min_length=1, max_length=20)
    role: str = Field(default="", max_length=30)


class AddressBookDeleteResult(BaseModel):
    deleted: bool
