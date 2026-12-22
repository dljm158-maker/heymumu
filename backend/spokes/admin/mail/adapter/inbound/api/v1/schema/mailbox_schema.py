from typing import Literal

from pydantic import BaseModel

MailFolder = Literal["inbox", "sent", "drafts"]


# 메일 한 통 (프론트 lib/admin-mail-api.ts의 MailItem과 같은 키)
class MailItem(BaseModel):
    id: str
    from_name: str
    from_email: str
    to_email: str
    reply_to_email: str
    subject: str
    body: str
    received_at: str  # ISO 8601. 화면에서 날짜 모양만 바꿔 보여 준다.


# GET /mails 응답
class MailboxResult(BaseModel):
    folder: MailFolder
    total_count: int
    mails: list[MailItem]
