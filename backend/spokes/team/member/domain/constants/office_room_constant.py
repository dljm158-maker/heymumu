class OfficeRoomConstant:
    """사무실 룸 규칙에 쓰는 고정값."""

    # 역할(룸) 5개. 표의 CHECK(docs/supabase-setup.sql)와 frontend/lib/office-roles.ts의 id와 같아야 한다.
    # 고른 역할은 룸 자리를 뜻할 뿐이다. 다른 권한 판단에 쓰지 않는다.
    ROLE_IDS = ("architect", "developer-1", "developer-2", "publisher", "dba")

    def __init__(self):
        pass
