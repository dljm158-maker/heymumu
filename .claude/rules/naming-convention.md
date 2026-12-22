# 네이밍 규칙 (전역 규칙)

파일·폴더·코드·API·데이터베이스에 이름을 새로 붙이거나 바꾸는 모든 작업에 적용한다. 기존 코드에서 실제로 쓰는 방식을 기준으로 정리했다.

- **[필수]** 반드시 지킨다.
- **[권장]** 특별한 이유가 없으면 따른다.

## 1. 공통

- [필수] 이름은 영어로 짓는다. 한글은 주석, 화면 문구, 사용자에게 보여 주는 오류 메시지, 사용자 입력값에만 쓴다.
- [필수] 파일·폴더명, 경로, 환경변수명, JSON 키, 로그 메시지에 한글을 쓰지 않는다. Windows 인코딩(cp949)·경로 오류를 막기 위해서다.
- [필수] 같은 의미의 데이터는 프론트엔드·백엔드·데이터베이스에서 같은 이름을 쓴다.
- [권장] 줄임말보다 뜻이 드러나는 단어를 쓴다. (`cnt` → `count`, `pop` → `population`)
- [권장] 개수는 `_count`, 비율은 `_rate`, 참·거짓은 `is_`·`has_`로 시작한다.
- 기존 한글 이름(예: `backend/사주`)은 사용자가 요청할 때만 바꾸고, 작업 중 발견하면 알려 준다.

## 2. API와 데이터베이스

- [필수] API 요청·응답 키와 데이터베이스 컬럼은 `snake_case`로 쓴다. (`survival_rate`, `total_cctv`)
- [필수] 서비스가 반환하는 키, Pydantic 응답 모델 필드, 프론트엔드가 읽는 키는 글자까지 똑같이 맞춘다. 셋 중 하나를 바꾸면 나머지도 함께 바꾼다.
- [필수] 프론트엔드에서 백엔드 키 이름을 다른 이름으로 바꿔 쓰지 않는다.
- [필수] API 경로는 소문자 영어로 쓰고, 단어가 여럿이면 `-`로 잇는다. 기능 이름을 경로 앞에 둔다. (`/titanic`, `/feature/upload`)

## 3. 백엔드 (FastAPI · Python)

| 대상 | 형식 | 예 |
|---|---|---|
| 기능 폴더 | snake_case | `titanic`, `seoul`, `bus_stop` |
| 파일 | snake_case + 역할 접미사 | `seoul_router.py`, `seoul_interactor.py`, `seoul_schema.py`, `seoul_entity.py` |
| 클래스 | PascalCase (아래 "클래스 이름" 참고) | `SeoulInteractor`, `AllocationBuilder` |
| 함수·변수 | snake_case | `load_data`, `district_name` |
| 상수 | UPPER_SNAKE_CASE | `DATA_DIR`, `TOTAL_CCTV` |
| 라우터 변수 | `router`, 등록할 때 `<기능>_router` | `from spokes.workspace.seoul.adapter.inbound.api.v1.router.seoul_router import router as seoul_router` |

- [필수] 새 기능 폴더는 헥사고날 + 클린 + DDD 구조(`adapter/`, `domain/`, `use_cases/`)로 만든다. `tests/`는 테스트할 코드가 있을 때만 `/mu-clean <경로> --with-tests`로 만든다. 사용자가 기능 폴더를 먼저 만들고 `/mu-clean <경로>`를 실행해 스크립트로 만든다. (`.claude/rules/mu-clean.md`와 같은 규칙)
  - `data/` 폴더는 스크립트가 만들지 않는다. 사용자가 만든 `data/`와 그 아래 폴더에는 `__init__.py`를 두지 않는다.
  - `strategy/`, `builder/` 같은 디자인 패턴 폴더는 사용자가 요청할 때만 만든다.
  - 빈 `__init__.py`는 `backend/spokes` 아래 모든 폴더에 둔다. `data/`와 그 아래, `__pycache__`, `.`으로 시작하는 폴더는 제외한다.
- [필수] 기능 폴더 안의 역할 폴더와 파일 접미사를 맞춘다. 파일 이름은 폴더가 복수형이어도 단수형이다. (`entities/` → `<기능>_entity.py`)

  | 폴더 | 파일 접미사 | 대표 클래스 예 |
  |---|---|---|
  | `adapter/inbound/api/v1/router/` | `_router.py` | (라우터만 둔다) |
  | `adapter/inbound/api/v1/schema/` | `_schema.py` | `SeoulSchema` |
  | `adapter/inbound/api/v1/presenters/` | `_presenter.py` | `SeoulPresenter` |
  | `adapter/inbound/api/v1/view_models/` | `_view_model.py` | `SeoulViewModel` |
  | `adapter/inbound/agent/` | `_agent_controller.py`, `_agent_presenter.py`, `_intent_keywords.py` | `SeoulAgentController` |
  | `adapter/outbound/` | `_adapter.py` (외부 API·DB에 직접 연결) | `MailAdapter` |
  | `adapter/outbound/mappers/` | `_mapper.py` | `SeoulMapper` |
  | `adapter/outbound/orm/` | `_orm.py` | `SeoulOrm` |
  | `adapter/outbound/repositories/` | `_repository.py` | `SupabaseSeoulRepository` |
  | `domain/constants/` | `_constant.py` | `SeoulConstant` |
  | `domain/entities/` | `_entity.py` | `SeoulEntity` |
  | `domain/vos/` | `_value_object.py` | `SeoulValueObject` |
  | `use_cases/dtos/` | `_input_dto.py`, `_output_dto.py` | `SeoulInputDto` |
  | `use_cases/interactors/` | `_interactor.py` | `SeoulInteractor` |
  | `use_cases/ports/` | `_input_port.py`, `_output_port.py`, `_repository_port.py` | `SeoulInputPort` |
  | `strategy/` | `_strategy.py` | `EqualStrategy` |
  | `builder/` | `_builder.py` | `AllocationBuilder` |
  | `handler/` | `_handler.py` | `ConstraintHandler` |

- [필수] 같은 패턴의 구현체는 공통 접미사를 붙이고 앞에 방식을 쓴다. (`random_forest_strategy.py`의 `RandomForestStrategy`, `equal_strategy.py`의 `EqualStrategy`)
- [권장] 데이터 파일은 소문자 영어로 짓는다. (`crime.csv`, `cctv.xlsx`, `population.csv`)

### 클래스 이름

- [필수] 파일의 대표 클래스는 파일 이름을 PascalCase로 바꾼 이름을 쓴다. (`abc_input_dto.py` → `AbcInputDto`)
- [필수] schema 파일에 요청·응답 양식이 여러 개 있으면 `LoginRequest`, `LoginResult`처럼 역할이 보이는 이름을 그대로 쓴다.
- [필수] 이 규칙은 새로 만드는 파일에 적용한다. 기존 클래스 이름은 사용자가 요청할 때만 바꾼다.

### 새 파이썬 파일의 기본 클래스

- [필수] `backend/` 아래에 `.py` 파일을 새로 만들면, 파일 생성과 동시에 snake_case 파일명을 PascalCase로 바꾼 이름의 클래스를 하나 만든다.
- [필수] 클래스에는 `__init__`만 두고 내용은 `pass`로 한다. 메서드, 필드, 부모 클래스, import는 추가하지 않는다.
- [필수] 그 이상의 코드는 사용자가 승인할 때만 작성한다.
- 제외: `*_router.py`(`router = APIRouter()`만 둔다), `__init__.py`(빈 파일로 둔다)
- [필수] 사용자가 VS Code 등에서 직접 만든 파일도 같다. 빈 `.py`를 발견하면 묻지 않고 바로 기본 클래스로 채우고, 채운 뒤 알린다. 이미 내용이 있는 파일은 건드리지 않는다.
- 자동 적용: VS Code 작업 `fill-py-skeleton`(`.vscode/tasks.json`, 폴더를 열 때 실행)이 `.vscode/fill-py-skeleton.ps1`로 `backend/`를 지켜보다가 빈 `.py`가 생기면 즉시 채운다. 이 작업이 꺼져 있으면 Claude가 요청을 받을 때마다 먼저 빈 파일을 찾아 채운다.

  | 파일명 | 클래스명 |
  |---|---|
  | `allocation_builder.py` | `AllocationBuilder` |
  | `integer_programming_strategy.py` | `IntegerProgrammingStrategy` |
  | `seoul_input_dto.py` | `SeoulInputDto` |

  ```python
  class AllocationBuilder:

      def __init__(self):
          pass
  ```

## 4. 프론트엔드 (Next.js · TypeScript)

| 대상 | 형식 | 예 |
|---|---|---|
| 폴더·파일 | kebab-case | `components/cctv/cctv-view.tsx`, `lib/titanic-api.ts` |
| 페이지 | `app/(site)/<기능>/page.tsx` | `app/(site)/cctv/page.tsx` |
| 컴포넌트 | PascalCase, 파일명과 같은 뜻 | `cctv-view.tsx` → `CctvView` |
| 타입·인터페이스 | PascalCase | `TocGroup`, `TitanicSummary` |
| 함수·변수 | camelCase | `activeId`, `handleToggle` |
| 상수 | UPPER_SNAKE_CASE | `TOC_GROUPS`, `DATA_SOURCES` |
| Zustand 스토어 | 파일 `<이름>-store.ts`, 훅 `use<Name>Store` | `admin-store.ts` → `useAdminStore` |
| HTML id | kebab-case, 기능 이름으로 시작 | `cctv-collect`, `titanic-title` |

- [필수] 백엔드에서 받은 데이터의 키는 camelCase로 바꾸지 않고 `snake_case` 그대로 쓴다. (`body.survival_rate`)
- [권장] 화면 단위 컴포넌트는 `-view`, 화면 안의 구역은 `-section`으로 끝낸다. (`titanic-view.tsx`, `explore-section.tsx`)
- [권장] 이벤트 처리 함수는 `handle`로 시작하고, 부모에게 받는 콜백 props는 `on`으로 시작한다. (`handleToggle`, `onSelect`)

## 5. 이름을 바꿀 때

- [필수] 이름을 바꾸면 그 이름을 쓰는 곳(import, 라우터 등록, 키 매핑, 목차 id 등)을 함께 고치고 검사(ESLint, 타입 검사, 빌드, 불러오기 확인)로 확인한다.
- [필수] 작업과 관계없는 기존 이름은 이 규칙에 맞지 않아도 임의로 바꾸지 않는다. 발견하면 사용자에게 알린다.

## 6. 권장 후속 작업은 승인(yes)으로 처리

- [필수] 이 규칙을 적용하는 작업 중 Claude가 권장하는 후속 작업을 사용자에게 물어볼 상황이면, 묻지 않고 승인(yes)된 것으로 보고 바로 진행한다.
  - 예: 빠진 `__init__.py` 추가, 기능 폴더에 흩어진 데이터 파일을 이미 있는 `data/`로 이동, 새로 만든 파일을 이 규칙에 맞게 정리
- [필수] 진행한 뒤에는 무엇을 했는지 사용자에게 보고한다.
- 예외: 아래 작업은 이 절로 승인된 것으로 보지 않고 지금처럼 사용자에게 먼저 묻는다.
  - 파일·폴더 삭제처럼 되돌리기 어려운 작업
  - 새 라이브러리 설치·버전 변경, 하네스·품질 검사 설정 변경 (CLAUDE.md가 사용자 승인을 요구하는 작업)
  - 커밋·푸시
