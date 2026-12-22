from abc import ABC, abstractmethod


class MemberRepositoryPort(ABC):
    """주소록(public.users)을 읽고 쓰는 곳. 이름·이메일·팀·담당 기능만 다룬다."""

    def __init__(self):
        pass

    @abstractmethod
    async def list_entries(self) -> list[dict]:
        """[{id, name, email, team, role}]"""

    @abstractmethod
    async def add_entry(self, entry: dict) -> dict:
        """새 회원을 넣고 넣은 행을 돌려준다."""

    @abstractmethod
    async def update_entry(self, entry_id: int, entry: dict) -> dict | None:
        """바꾼 행을 돌려준다. 없으면 None."""

    @abstractmethod
    async def delete_entry(self, entry_id: int) -> bool:
        """지웠으면 True, 없으면 False."""
