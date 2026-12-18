from pydantic import BaseModel


class LoginModel:

    def __init__(self):
        pass


# GET /auth/me 응답: 구글로 로그인한 사람의 공개 정보만 돌려준다. (토큰은 넣지 않는다)
class GoogleUser(BaseModel):
    name: str
    email: str
    picture: str | None = None
