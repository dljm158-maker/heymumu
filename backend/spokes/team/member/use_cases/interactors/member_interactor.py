from shared.auth.domain.entities.auth_entity import AuthEntity
from shared.auth.use_cases.interactors.auth_interactor import AuthAccessError, AuthInteractor, MemberSession
from spokes.team.member.adapter.inbound.api.v1.schema.member_schema import (
    AddressBookEntry,
    AddressBookInput,
    AddressBookResult,
    MemberProfile,
)
from spokes.team.member.adapter.outbound.repositories.supabase_member_repository import (
    MemberRepositoryError,
    SupabaseMemberRepository,
    address_book_excluded_emails,
)
from spokes.team.member.domain.constants.member_constant import MemberConstant
from spokes.team.member.domain.entities.member_entity import MemberEntity
from spokes.team.member.use_cases.ports.member_repository_port import MemberRepositoryPort


class MemberInteractor:
    """팀원 공간의 처리 순서: 내 정보, 비밀번호 설정, 주소록."""

    def __init__(self, repository: MemberRepositoryPort | None = None):
        self._repository = repository or SupabaseMemberRepository()

    def profile(self, member: MemberSession) -> MemberProfile:
        return MemberProfile(
            name=member.name,
            team="관리자" if member.is_admin else member.team,
            role=member.role,
            is_admin=member.is_admin,
            password_set=member.password_set,
            can_enter_office=MemberEntity.can_enter_office(member.team, member.is_admin, member.password_set),
            # MemberSession은 관리자이거나 명단 확인을 통과한 회원에게만 만들어진다.
            can_enter_lounge=MemberEntity.can_enter_lounge(not member.is_admin, member.is_admin, member.password_set),
        )

    async def change_password(self, member: MemberSession, password: str, password_confirm: str) -> None:
        await AuthInteractor().set_password(member, password, password_confirm)

    # --- 주소록 ---
    async def address_book(self, member: MemberSession) -> AddressBookResult:
        """명단 회원 목록. 사무실에 들어갈 수 있는 사람만 본다. 설정값으로 뺀 메일은 백엔드에서 제외한다."""
        if not MemberEntity.can_enter_office(member.team, member.is_admin, member.password_set):
            raise AuthAccessError(403, "주소록을 볼 수 있는 권한이 없습니다.")
        excluded = address_book_excluded_emails()
        entries = [
            self._entry(row)
            for row in await self._repository.list_entries()
            if AuthEntity.normalize_email(str(row.get("email") or "")) not in excluded
        ]
        return AddressBookResult(entries=entries, teams=list(MemberConstant.TEAMS), can_edit=member.is_admin)

    async def add_entry(self, payload: AddressBookInput) -> AddressBookEntry:
        entry = self._clean(payload)
        await self._ensure_unique(entry["email"], None)
        return self._entry(await self._repository.add_entry(entry))

    async def update_entry(self, entry_id: int, payload: AddressBookInput) -> AddressBookEntry:
        await self._ensure_visible(entry_id)
        entry = self._clean(payload)
        await self._ensure_unique(entry["email"], entry_id)
        row = await self._repository.update_entry(entry_id, entry)
        if row is None:
            raise MemberRepositoryError(404, "주소록에서 찾을 수 없습니다.")
        return self._entry(row)

    async def delete_entry(self, entry_id: int) -> None:
        await self._ensure_visible(entry_id)
        if not await self._repository.delete_entry(entry_id):
            raise MemberRepositoryError(404, "주소록에서 찾을 수 없습니다.")

    # --- 내부 ---
    def _clean(self, payload: AddressBookInput) -> dict:
        team = payload.team.strip()
        if team not in MemberConstant.TEAMS:
            raise MemberRepositoryError(422, "팀을 목록에서 골라 주세요.")
        email = AuthEntity.normalize_email(payload.email)
        if email in address_book_excluded_emails():
            raise MemberRepositoryError(422, "이 이메일은 주소록에 넣을 수 없습니다.")
        name = payload.name.strip()
        if not name:
            raise MemberRepositoryError(422, "이름을 입력해 주세요.")
        return {"name": name, "email": email, "team": team, "role": payload.role.strip()}

    async def _ensure_unique(self, email: str, entry_id: int | None) -> None:
        for row in await self._repository.list_entries():
            if AuthEntity.normalize_email(str(row.get("email") or "")) == email and row.get("id") != entry_id:
                raise MemberRepositoryError(409, "같은 이메일이 이미 주소록에 있습니다.")

    async def _ensure_visible(self, entry_id: int) -> None:
        """목록에 보이지 않는 행(제외한 메일)은 고치거나 지울 수 없다."""
        excluded = address_book_excluded_emails()
        for row in await self._repository.list_entries():
            if row.get("id") == entry_id:
                if AuthEntity.normalize_email(str(row.get("email") or "")) in excluded:
                    break
                return
        raise MemberRepositoryError(404, "주소록에서 찾을 수 없습니다.")

    def _entry(self, row: dict) -> AddressBookEntry:
        return AddressBookEntry(
            id=int(row.get("id") or 0),
            name=str(row.get("name") or ""),
            email=AuthEntity.normalize_email(str(row.get("email") or "")),
            team=str(row.get("team") or "").strip(),
            role=str(row.get("role") or "").strip(),
        )
