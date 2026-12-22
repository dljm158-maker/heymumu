from pydantic import BaseModel, Field

SEND_EMAIL_MAX_ATTACHMENTS = 3


class EmailAttachment(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    content_base64: str = Field(min_length=1)


# POST /send-email 요청 (프론트 mail-workspace.tsx의 SendEmailRequest와 같은 키)
class SendEmailRequest(BaseModel):
    to_email: str = Field(min_length=3, max_length=254)
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=20000)
    attachments: list[EmailAttachment] = Field(default_factory=list, max_length=SEND_EMAIL_MAX_ATTACHMENTS)


# POST /send-email 응답
class SendEmailResult(BaseModel):
    sent: bool
    message_id: str
