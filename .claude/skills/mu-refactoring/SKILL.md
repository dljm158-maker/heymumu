---
name: mu-refactoring
description: "기존 MVC 기능 폴더(controller, model, service, repository)의 파일을 코드는 그대로 둔 채 헥사고날 + 클린 + DDD 구조의 역할 폴더로 옮기고 이름을 바꾸는 명령어"
argument-hint: "<기능 폴더 경로> (예: backend/spokes/workspace/seoul)"
disable-model-invocation: true
---

# mu-refactoring

대상: $ARGUMENTS

기존 MVC 기능 폴더의 파일을 **코드 내용은 그대로 둔 채** 헥사고날 + 클린 + DDD 구조로 옮긴다.
바뀌는 것은 폴더 위치, 파일 이름, 그리고 옮긴 경로를 가리키는 import·모듈 경로·`__file__` 기준 경로뿐이다.
클래스 이름, 함수, 로직은 바꾸지 않는다. 다 비워진 MVC 폴더만 지운다.
기계적인 일은 `scripts/refactor.py`가 하고, 판단과 확인은 Claude가 한다. 목표 구조는 `/mu-clean`과 같다.

## 옮기는 규칙

| 원래 | 새 위치 | 이름 |
|---|---|---|
| `controller/` | `adapter/inbound/api/v1/router/` | `x_controller.py` → `x_router.py` |
| `service/` | `use_cases/interactors/` | `x_service.py` → `x_interactor.py` |
| `service/` 중 외부 API나 DB에 직접 연결하는 것 | `adapter/outbound/` | `x_service.py` → `x_adapter.py` |
| `repository/` | `adapter/outbound/repositories/` | 그대로 |
| `model/` | 아래 분류대로 | `x_model.py` → `x_<역할>.py`, `_model`로 안 끝나면 그대로 |

### model 분류

| 내용 | 새 위치 | 이름 예 |
|---|---|---|
| Pydantic 요청·응답 양식 (`BaseModel`) | `adapter/inbound/api/v1/schema/` | `cctv_model.py` → `cctv_schema.py` |
| DB 테이블 클래스 (`__tablename__`, `Base`) | `adapter/outbound/orm/` | `x_orm.py` |
| 계층 사이에서 값만 전달하는 클래스 (메서드 없는 dataclass 등) | `use_cases/dtos/` | `x_input_dto.py` 또는 `x_output_dto.py` (스크립트는 `x_dto.py`로 계획하므로 `plan.json`에서 둘 중 하나로 고치고, 애매하면 묻는다) |
| 업무 규칙이나 핵심 개념을 담은 클래스 | `domain/entities/` | `x_entity.py` |

- 스크립트는 schema·orm·dto만 자동으로 분류한다. 메서드가 있는 클래스, 여러 종류가 섞인 파일은 `ask`로 남긴다.
- **애매하면 옮기지 않고 사용자에게 묻는다.** entity로 보낼지도 사용자가 정한다.

### 외부 연결 service

- **외부 API나 DB에 직접 연결하는 service는 `adapter/outbound/`로 보낸다.** 업무 순서를 진행하는 service만 `use_cases/interactors/`로 간다.
- 스크립트는 `imaplib`, `smtplib`, `requests`, `httpx`, `resend`, `googlemaps`, `supabase`, `sqlalchemy` 등을 import하는 service를 찾아 `adapter/outbound/x_adapter.py`로 계획한다. 목록은 `refactor.py`의 `EXTERNAL_MODULES`다.
- 계획표를 보여줄 때 service 파일을 직접 읽고 확인한다. 목록에 없는 방식으로 바깥에 연결하면 `plan.json`에서 행선지를 고친다.
- 외부 연결 코드와 업무 순서 코드가 한 파일에 섞여 있으면 쪼개지 않는다. 파일째 옮기고, 어떻게 나누면 좋을지 의견만 보고한다.
- 옮긴 뒤 `.env` 같은 경로(`parents[n]`)는 최종 위치 기준으로 다시 계산하고, 옮기기 전과 같은 `.env`를 가리키는지 확인한다. backend 앱은 `backend/.env`, 단독 실행 앱은 자기 폴더의 `.env`(예: `persona/.env`)다. `.env` 내용은 출력하지 않는다.

### 단독으로 실행하는 앱

- **단독으로 실행하는 앱은 기존 import 기준을 유지한다.** 자기 `main.py`가 있고 그 폴더에서 따로 켜는 앱(예: `guest/persona`, `uvicorn main:app --port 8081`)은 `from model.x import`처럼 앱 폴더를 기준으로 import한다. 옮긴 뒤에도 `from adapter.inbound.api.v1.schema.x import`처럼 같은 기준으로 고치고, `spokes....` 경로로 바꾸지 않는다.
- 스크립트는 이 방식의 import를 고치지 못한다. `apply` 뒤 Claude가 앱 폴더 안의 `.py`(앱의 `main.py`, 테스트 파일 포함)를 직접 고친다.
- 확인도 앱 폴더를 기준으로 한다. 그 폴더를 `sys.path`에 넣고 import 실패를 세고, 그 폴더에서 서버를 켜서 API 경로를 비교한 뒤, 켠 서버를 끈다.
- backend 전체 `check`에서는 이 앱의 모듈이 실패로 잡힌다. 옮기기 전부터 그랬다면 새 실패로 보지 않는다.

### 그대로 두는 폴더

- `strategy/`, `builder/`, `handler/`는 옮기지 않는다. 단, 그 안의 import가 옮긴 파일을 가리키면 새 경로로 고친다(스크립트가 자동으로 함).
- `data/`, 이미 있는 클린 구조 파일, 대상 바로 아래가 아닌 하위 MVC 폴더(예: `<기능>/service/service/`처럼 겹친 폴더)도 옮기지 않는다. 겹친 폴더는 보고하고, 정리할지 사용자에게 묻는다.
- `infra/`처럼 MVC가 아닌 폴더에 코드가 있으면 계획에 넣지 않고, 어느 계층으로 보낼지 의견을 붙여 사용자에게 묻는다. 사용자가 정하면 `plan.json`에 항목을 추가한다.

### `data/`, `tests/`는 필요할 때만 만든다

- 옮기는 동안 `data/`, `tests/`를 새로 만들지 않는다.
- 데이터셋이 있고 그것을 읽는 코드가 있을 때만 `data/`를, 옮길 테스트 코드가 있을 때만 `tests/`를 만든다. 만들기 전에 사용자에게 확인한다.
- 이미 있는 `data/`, `tests/`는 그대로 둔다.

### 이름 충돌

- 새 경로에 파일이 이미 있으면 `/mu-clean` 기본 뼈대와 내용이 같을 때만 교체한다. 공백·줄바꿈 차이는 무시한다.
- 다른 코드가 들어 있으면 건너뛰고 보고한다. 그 MVC 파일은 원래 자리에 남는다.

## 실행 순서

스크립트는 프로젝트 루트에서 `python .claude/skills/mu-refactoring/scripts/refactor.py <명령>`으로 실행한다.
계획·검사 결과 JSON은 저장소 밖(임시 폴더)에 저장한다. 저장소 안에 두면 git 변경으로 잡힌다.

### [실행 전]

1. `$ARGUMENTS`가 비어 있으면 묻는다. **한 번에 기능 폴더 하나만** 처리한다.
2. git에 커밋되지 않은 변경이 있으면 멈추고 알린다. (`plan`·`apply`가 스스로 검사해서 `ERROR`로 멈춘다)
3. 옮기기 전 상태를 기록한다.

   ```
   refactor.py check --out <임시폴더>/before.json
   ```

4. 계획을 만든다. 아무것도 바꾸지 않는다.

   ```
   refactor.py plan --target $ARGUMENTS --out <임시폴더>/plan.json
   ```

5. 사용자에게 보여주고 확인을 받는다.
   - **"원래 경로 → 새 경로 → 이유" 표** (`처리`가 move / replace / skip / ask)
   - **교체할 뼈대 목록**
   - `ask` 파일마다 클래스를 읽고 schema·orm·dto·entity 중 무엇이 맞아 보이는지 의견을 붙여 묻는다.
6. 사용자 답에 따라 `plan.json`의 `ask` 항목을 고친다. 옮기면 `action`을 `move`로, `dest`를 새 경로로 바꾼다. 옮기지 않으면 `skip`으로 바꾼다. 사용자가 확인하기 전에는 `apply`하지 않는다.

### [이동과 import]

7. 확인받은 계획으로 옮긴다.

   ```
   refactor.py apply --plan <임시폴더>/plan.json
   ```

   스크립트가 하는 일:
   - `git mv`로 옮긴다. 교체할 뼈대가 있으면 그 뼈대를 지운 뒤 옮긴다.
   - backend 안 모든 `.py`에서 옮긴 모듈의 import와 문자열로 적힌 모듈 경로(`backend.` 접두사 포함)를 새 경로로 바꾼다.
   - 영향받는 상대 import(`from ..service.x import`)는 절대 경로 import로 바꾼다.
   - 새 폴더에 `__init__.py`가 없으면 만든다.
   - MVC 폴더에 `__init__.py`와 `__pycache__` 말고 남은 파일이 없을 때만 그 폴더를 지운다. `__init__.py`에 코드가 있으면 지우지 않고 `KEPT`로 보고한다. 그 내용을 사용자에게 보여준다.
8. 출력의 `CHECK __file__` 줄을 하나씩 열어 고친다.
   - `Path(__file__).parent...`나 `parents[n]`으로 CSV·`.env` 등을 찾는 코드는 폴더 깊이가 바뀐 만큼 단계를 맞춘다.
   - 고친 뒤 그 경로에 파일이 실제로 있는지 확인한다.
9. 스크립트가 못 고친 import도 찾아서 고친다. 예: `from 패키지.model import cctv_model`처럼 모듈을 이름으로 가져오는 경우. 단, 코드 로직은 바꾸지 않는다.

### [실행 후]

10. 옮긴 뒤 상태를 기록하고 비교한다.

    ```
    refactor.py check --out <임시폴더>/after.json
    refactor.py compare <임시폴더>/before.json <임시폴더>/after.json
    ```

    - 새로 생긴 import 실패(`NEW FAIL`)가 없어야 하고, API 경로 목록이 같아야 한다(`routes: identical`).
11. 서버가 실제로 켜지는지 확인한다. backend 의존성(`resend` 등)이 설치된 conda 환경 `venv`의 파이썬(`C:\Users\hi\anaconda3\envs\venv\python.exe`)으로 `backend`에서 `-m uvicorn main:app --port 8765`을 백그라운드로 켜고, `http://127.0.0.1:8765/openapi.json`이 응답하는지 본 뒤 그 프로세스를 끈다.
    - 옮기기 전부터 `main.py`가 안 켜지던 상태라면 그 사실을 그대로 보고한다.
12. 확인하면서 생긴 `__pycache__`를 지운다.

## 필수 규칙 (MUST)

- 코드 내용(클래스 이름, 함수, 로직)은 바꾸지 않는다. 경로를 가리키는 줄만 고친다.
- 이미 있는 클린 구조 파일은 `/mu-clean` 기본 뼈대일 때만 교체하고, 그 밖에는 수정하지 않는다.
- `strategy`, `builder`, `handler` 폴더는 옮기지 않는다.
- 사용자 확인 없이 `apply`하지 않는다. 한 번에 기능 폴더 하나만 처리한다.
- 커밋은 사용자가 요청할 때만 한다. 요청받으면 검사를 통과한 뒤 앱 하나씩 따로 커밋하고, `.env`가 들어가지 않았는지 확인한다. 푸시는 하지 않는다.

## 보고

아래를 나눠서 보고한다.

1. **옮긴 파일**: 원래 경로 → 새 경로 (뼈대 교체한 것 표시)
2. **건너뛴 파일**: 이유와 함께 (코드가 있는 파일과 충돌, 사용자가 남기기로 한 파일)
3. **실패한 import**: `compare` 결과의 `NEW FAIL`, 그리고 옮기기 전부터 있던 실패는 따로
4. **고친 경로**: import를 고친 파일, `__file__` 경로를 고친 곳
5. **지운 폴더 / 남은 폴더**
6. **서버·API 경로**: 서버 실행 결과, API 경로 목록 비교 결과
7. **의견**: `strategy`, `builder`, `handler` 폴더가 나중에 어느 계층으로 가면 좋을지. 예를 들어 알고리즘 선택이면 `domain/strategies/`, 조립 과정이면 `use_cases/` 등 파일을 읽고 판단한 근거를 함께 적는다.
