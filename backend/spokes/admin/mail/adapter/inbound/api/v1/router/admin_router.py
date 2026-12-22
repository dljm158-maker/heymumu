from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse

from spokes.admin.mail.adapter.inbound.api.v1.schema.mailbox_schema import MailboxResult, MailFolder
from spokes.admin.mail.adapter.inbound.api.v1.schema.send_email_schema import SendEmailRequest, SendEmailResult
from spokes.admin.mail.use_cases.interactors.admin_mail_interactor import AdminMailError, AdminMailService
from shared.auth.adapter.outbound.auth_adapter import get_admin_email
from shared.auth.adapter.outbound.google_auth_adapter import ACCESS_COOKIE, REFRESH_COOKIE, GoogleAuthService

# 관리자 전용 API. 요청마다 관리자인지 확인한 뒤 서비스를 호출한다.
router = APIRouter()


# 관리자 메일 화면(/admin/mail-manager)의 '보내기'. 관리자 확인 → Resend 발송은 AdminMailService가 한다.
@router.post("/send-email", response_model=SendEmailResult)
async def send_email(payload: SendEmailRequest, request: Request, response: Response):
    service = AdminMailService(get_admin_email())
    try:
        admin = await service.require_admin(request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE))
        if admin.renewed is not None:
            GoogleAuthService().set_session_cookies(response, admin.renewed)
        return await service.send(payload)
    except AdminMailError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error


# 관리자 메일 화면의 메일함. 관리자 확인 → Gmail 읽기(읽기 전용)는 AdminMailService가 한다.
@router.get("/mails", response_model=MailboxResult)
async def list_mails(folder: MailFolder, request: Request, response: Response):
    service = AdminMailService(get_admin_email())
    try:
        admin = await service.require_admin(request.cookies.get(ACCESS_COOKIE), request.cookies.get(REFRESH_COOKIE))
    except AdminMailError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message) from error
    try:
        result = await service.list_mails(folder)
    except AdminMailError as error:
        # 메일을 못 읽어도 새로 연장된 로그인 쿠키는 전달해야 로그인이 풀리지 않는다.
        failed = JSONResponse({"detail": error.message}, status_code=error.status_code)
        if admin.renewed is not None:
            GoogleAuthService().set_session_cookies(failed, admin.renewed)
        return failed
    if admin.renewed is not None:
        GoogleAuthService().set_session_cookies(response, admin.renewed)
    response.headers["Cache-Control"] = "no-store"
    return result
