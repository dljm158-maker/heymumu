from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from spokes.admin.mail.adapter.inbound.api.v1.schema.mailbox_schema import MailboxResult, MailFolder
from spokes.admin.mail.adapter.inbound.api.v1.schema.send_email_schema import SendEmailRequest, SendEmailResult
from spokes.admin.mail.use_cases.interactors.admin_mail_interactor import AdminMailError, AdminMailService
from shared.auth.adapter.inbound.api.v1.router.google_auth_router import require_admin
from shared.auth.adapter.outbound.google_auth_adapter import GoogleAuthService

# 관리자 전용 API. 라우터 전체에 공통 관리자 검사(require_admin)를 건다.
# 이 라우터에 주소를 새로 추가해도 관리자 검사가 자동으로 적용된다. (메일 조회·발송 등)
router = APIRouter(dependencies=[Depends(require_admin)])


# 관리자 메일 화면(/admin/mail-manager)의 '보내기'. Resend 발송은 AdminMailService가 한다.
@router.post("/send-email", response_model=SendEmailResult)
async def send_email(payload: SendEmailRequest, request: Request):
    service = AdminMailService(request.state.admin.email)
    try:
        return await service.send(payload)
    except AdminMailError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error


# 관리자 메일 화면의 메일함. Gmail 읽기(읽기 전용)는 AdminMailService가 한다.
@router.get("/mails", response_model=MailboxResult)
async def list_mails(folder: MailFolder, request: Request):
    admin = request.state.admin
    try:
        return await AdminMailService(admin.email).list_mails(folder)
    except AdminMailError as error:
        # 메일을 못 읽어도 새로 연장된 로그인 쿠키는 전달해야 로그인이 풀리지 않는다.
        failed = JSONResponse({"detail": error.message}, status_code=error.status_code, headers={"Cache-Control": "no-store"})
        if admin.renewed is not None:
            GoogleAuthService().set_session_cookies(failed, admin.renewed)
        return failed
