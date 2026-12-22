# 헥사고날 + 클린 + DDD 기능 폴더 (전역 규칙)

`backend/spokes` 아래 기능 폴더에 적용한다. 구조와 생성 절차는 스킬 `/mu-clean`(`.claude/skills/mu-clean/SKILL.md`, `scripts/scaffold.py`)을 따른다.
패턴 샘플은 `backend/spokes/workspace/titanic`, `backend/spokes/workspace/seoul`, `backend/spokes/guest/persona`다.

- **[필수]** 반드시 지킨다.
- **[권장]** 특별한 이유가 없으면 따른다.

## 1. 구조

- [필수] 기능 폴더의 최상위는 `adapter/`(헥사고날), `domain/`(DDD), `use_cases/`(클린)이고, 그 아래는 모든 기능 폴더가 같은 모양이다. 목록은 `scaffold.py`의 `LAYOUT`·`FILES`가 원본이다.
- [필수] 구조를 비교할 때는 폴더 구조만 본다. 시스템마다 파일 개수가 다른 것, `strategies`·`builder` 같은 디자인 패턴 폴더는 차이로 보지 않는다.
- [필수] `tests/`와 `data/`는 필요할 때만 만드는 폴더다. 없는 것을 누락이나 오류로 보지 않는다. 테스트를 작성할 때는 `scaffold.py --with-tests`로 `tests/`와 `tests/__init__.py`를 만든다.

## 2. 새 기능 폴더 만들기

- [필수] 사용자가 기능 폴더를 먼저 만들고 `/mu-clean <경로>`를 실행하면, 스크립트로 폴더·파일·`__init__.py`를 만든다. 손으로 만들지 않는다.
- [필수] 파일 이름은 폴더가 복수형이어도 단수형이다. (`entities/` → `<기능>_entity.py`)
- [필수] 파일 안에는 파일 이름의 PascalCase 클래스와 `__init__`, `pass`만 둔다. (`abc_input_dto.py` → `AbcInputDto`) router 파일만 `router = APIRouter()`를 둔다.
- [필수] dto는 `<기능>_input_dto.py`와 `<기능>_output_dto.py` 두 개로 나눈다.

## 3. `__init__.py`

- [필수] `backend/spokes` 아래 모든 폴더에는 빈 `__init__.py`를 무조건 둔다. `__pycache__`와 `.`으로 시작하는 폴더는 제외한다.
- [필수] `data/` 폴더와 그 아래 폴더(`data/derived_data` 등)에는 `__init__.py`를 만들지 않는다. 데이터 파일을 두는 곳이라 파이썬 패키지가 아니다.
- [필수] 사용자가 `backend/spokes` 아래에 만든 폴더에 `__init__.py`가 없는 걸 발견하면 묻지 않고 바로 만들고 알린다. 이미 있는 `__init__.py`는 건드리지 않는다.

## 4. 하지 않는 것

- [필수] 이미 있는 파일은 덮어쓰지 않는다. 폴더·파일을 지우거나 옮기거나 이름을 바꾸지 않는다. 패턴과 다른 파일은 알리기만 한다.
- [필수] 기본 뼈대 이상의 코드(메서드, import, 부모 클래스, API 주소)는 사용자가 승인할 때만 쓴다.
- [필수] `backend/main.py` 라우터 등록, 커밋·푸시는 하지 않는다.
