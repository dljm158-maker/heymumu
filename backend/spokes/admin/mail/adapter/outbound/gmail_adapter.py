import email
import imaplib
import logging
import os
import re
from email.message import EmailMessage
from email.policy import default as default_policy
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser

from spokes.admin.mail.adapter.inbound.api.v1.schema.mailbox_schema import MailboxResult, MailFolder, MailItem

# Gmail 메일함을 읽기 전용(IMAP)으로 연다. 삭제·이동·'읽음' 표시는 하지 않는다.
# 비밀번호(GMAIL_APP_PASSWORD)는 backend/.env에서 읽고, 화면·오류·로그 어디에도 남기지 않는다.

IMAP_HOST = "imap.gmail.com"
IMAP_TIMEOUT = 10.0
MAIL_LIMIT = 20
MAX_MAIL_BYTES = 200 * 1024  # 큰 첨부파일까지 내려받지 않도록 메일마다 앞부분만 읽는다
MAX_BODY_LENGTH = 20000
# Gmail은 폴더 이름이 언어 설정마다 달라서(예: 보낸편지함) 이름 대신 표시(flag)로 찾는다.
FOLDER_FLAGS = {"sent": b"\\sent", "drafts": b"\\drafts"}

LIST_PATTERN = re.compile(rb'\((?P<flags>[^)]*)\) (?:"[^"]*"|NIL) (?P<name>.+)')
UID_PATTERN = re.compile(rb"UID (\d+)")
DATE_PATTERN = re.compile(rb'INTERNALDATE "([^"]+)"')
INVISIBLE_PATTERN = re.compile("[\u00ad\u034f\u200b-\u200f\u2060\ufeff]")

logger = logging.getLogger(__name__)


class MailboxConfigError(Exception):
    """GMAIL_APP_PASSWORD가 없다."""


class MailboxLoginError(Exception):
    """Gmail이 주소 또는 앱 비밀번호를 거절했다."""


class MailboxReadError(Exception):
    """Gmail에 연결하지 못했거나 메일을 읽지 못했다."""


class HtmlTextParser(HTMLParser):
    """HTML 메일에서 글자만 뽑는다. 스크립트와 추적 이미지가 화면에서 실행되지 않게 한다."""

    SKIP_TAGS = {"script", "style", "title"}
    BREAK_TAGS = {"br", "p", "div", "tr", "li", "h1", "h2", "h3", "h4", "table"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self._parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP_TAGS:
            self._skip_depth += 1
        elif tag in self.BREAK_TAGS:
            self._parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.SKIP_TAGS and self._skip_depth:
            self._skip_depth -= 1

    def handle_data(self, data):
        if not self._skip_depth:
            self._parts.append(re.sub(r"\s+", " ", data))

    def text(self) -> str:
        return "".join(self._parts)


class GmailService:

    def __init__(self, address: str):
        self._address = address

    def list_mails(self, folder: MailFolder) -> MailboxResult:
        """Return the newest mails of one folder, newest first."""
        # Google은 앱 비밀번호를 네 글자씩 띄어 보여 주므로 띄어쓰기를 없앤다.
        password = "".join(os.getenv("GMAIL_APP_PASSWORD", "").split())
        if not password:
            raise MailboxConfigError()
        try:
            with imaplib.IMAP4_SSL(IMAP_HOST, timeout=IMAP_TIMEOUT) as client:
                self._login(client, password)
                return self._read_folder(client, folder)
        except (imaplib.IMAP4.error, OSError) as error:
            logger.warning("Gmail read failed: %s", type(error).__name__)
            raise MailboxReadError() from None

    def _login(self, client: imaplib.IMAP4_SSL, password: str) -> None:
        try:
            client.login(self._address, password)
        except imaplib.IMAP4.abort:
            raise  # 연결이 끊긴 것이지 비밀번호가 틀린 것이 아니다
        except (imaplib.IMAP4.error, UnicodeEncodeError):
            logger.warning("Gmail login rejected")
            raise MailboxLoginError() from None

    def _read_folder(self, client: imaplib.IMAP4_SSL, folder: MailFolder) -> MailboxResult:
        status, data = client.select(self._folder_name(client, folder), readonly=True)
        if status != "OK":
            raise MailboxReadError()
        total_count = int(data[0] or 0)
        if total_count == 0:
            return MailboxResult(folder=folder, total_count=0, mails=[])

        first = max(1, total_count - MAIL_LIMIT + 1)
        # PEEK: 읽어도 '읽음'으로 바뀌지 않는다.
        status, rows = client.fetch(f"{first}:{total_count}", f"(UID INTERNALDATE BODY.PEEK[]<0.{MAX_MAIL_BYTES}>)")
        if status != "OK":
            raise MailboxReadError()
        mails = [self._to_mail_item(row[0], row[1]) for row in rows if isinstance(row, tuple)]
        mails.reverse()
        return MailboxResult(folder=folder, total_count=total_count, mails=mails)

    def _folder_name(self, client: imaplib.IMAP4_SSL, folder: MailFolder) -> str:
        if folder == "inbox":
            return "INBOX"
        status, rows = client.list()
        if status == "OK":
            for row in rows:
                match = LIST_PATTERN.match(row) if isinstance(row, bytes) else None
                if match and FOLDER_FLAGS[folder] in match["flags"].lower().split():
                    return match["name"].decode("ascii")
        logger.warning("Gmail folder not found: %s", folder)
        raise MailboxReadError()

    def _to_mail_item(self, info: bytes, raw: bytes) -> MailItem:
        message = email.message_from_bytes(raw, policy=default_policy)
        uid = UID_PATTERN.search(info)
        date = DATE_PATTERN.search(info)
        if uid is None or date is None:
            raise MailboxReadError()
        from_name, from_email = self._address_of(message, "From")
        _, to_email = self._address_of(message, "To")
        _, reply_to_email = self._address_of(message, "Reply-To")
        return MailItem(
            id=uid[1].decode(),
            from_name=from_name or from_email,
            from_email=from_email,
            to_email=to_email,
            reply_to_email=reply_to_email or from_email,
            subject=self._header(message, "Subject"),
            body=self._body(message),
            received_at=parsedate_to_datetime(date[1].decode("ascii")).isoformat(),
        )

    def _header(self, message: EmailMessage, name: str) -> str:
        try:
            return self._clean(str(message[name] or ""))
        except (ValueError, LookupError, AttributeError, TypeError):
            return ""  # 형식이 깨진 메일 한 통 때문에 목록 전체가 실패하지 않게 한다

    def _address_of(self, message: EmailMessage, name: str) -> tuple[str, str]:
        try:
            addresses = message[name].addresses if message[name] else ()
            if not addresses:
                return "", ""
            return self._clean(addresses[0].display_name), self._clean(addresses[0].addr_spec)
        except (ValueError, LookupError, AttributeError, TypeError):
            return "", ""

    def _body(self, message: EmailMessage) -> str:
        for kind in ("plain", "html"):
            part = message.get_body(preferencelist=(kind,))
            if part is None:
                continue
            try:
                content = part.get_content()
            except (LookupError, ValueError):
                content = (part.get_payload(decode=True) or b"").decode("utf-8", "replace")
            if kind == "html":
                parser = HtmlTextParser()
                parser.feed(content)
                parser.close()
                content = parser.text()
            text = self._clean(content)
            if text:
                return text if len(text) <= MAX_BODY_LENGTH else f"{text[:MAX_BODY_LENGTH]}\n\n…(뒷부분 생략)"
        return ""

    def _clean(self, text: str) -> str:
        # 깨진 글자는 JSON으로 보낼 수 없어 ?로 바꾸고, 보이지 않는 글자와 지나친 빈 줄을 정리한다.
        text = INVISIBLE_PATTERN.sub("", text.encode("utf-8", "replace").decode("utf-8")).replace("\r\n", "\n")
        text = re.sub(r"[ \t\u00a0]+\n", "\n", text)
        return re.sub(r"\n\s*\n\s*\n+", "\n\n", text).strip()
