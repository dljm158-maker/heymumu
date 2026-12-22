---
name: mu-clean
description: "backend/spokes 아래 기능 폴더에 헥사고날 + 클린 + DDD 구조의 폴더, 기본 클래스 파일, __init__.py를 스캐폴드로 만드는 명령어"
argument-hint: "<기능 폴더 경로> (예: backend/spokes/abc)"
disable-model-invocation: true
---

# mu-clean

대상: $ARGUMENTS

사용자가 먼저 만든 기능 폴더(`backend/spokes/...`)에 헥사고날 + 클린 + DDD 구조를 스캐폴드한다. 기능 구현은 하지 않는다.
패턴은 `backend/spokes/workspace/titanic`, `backend/spokes/workspace/seoul`, `backend/spokes/guest/persona`에서 뽑았다.
폴더·파일 목록의 원본은 `scripts/scaffold.py`의 `LAYOUT`, `FILES`이고, 이 문서는 그 설명과 실행 절차다.

## 만드는 구조 (`{f}` = 기능 폴더 이름)

```
{f}/
  adapter/                          헥사고날: 바깥과 연결하는 어댑터
    inbound/                        들어오는 쪽
      agent/                        {f}_agent_controller.py, {f}_agent_presenter.py, {f}_intent_keywords.py
      api/v1/
        presenters/                 {f}_presenter.py
        router/                     {f}_router.py   (APIRouter만)
        schema/                     {f}_schema.py
        view_models/                {f}_view_model.py
    outbound/                       나가는 쪽
      mappers/                      {f}_mapper.py
      orm/                          {f}_orm.py
      repositories/                 supabase_{f}_repository.py
  domain/                           DDD: 핵심 규칙
    constants/                      {f}_constant.py
    entities/                       {f}_entity.py
    vos/                            {f}_value_object.py
  use_cases/                        클린: 유스케이스
    dtos/                           {f}_input_dto.py, {f}_output_dto.py
    interactors/                    {f}_interactor.py
    ports/                          {f}_input_port.py, {f}_output_port.py, {f}_repository_port.py
  tests/                            (파일 없음, 테스트할 코드가 있을 때만)
```

- `strategies`, `builder` 같은 디자인 패턴 폴더와 시스템 전용 파일(titanic의 `extract_interactor.py`, 속성별 `age_vo.py` 등)은 만들지 않는다.
- 파일 이름은 폴더가 복수형이어도 단수형이다. (`entities/` → `{f}_entity.py`)

### `data/`, `tests/`는 필요할 때만 만든다

- 데이터셋(CSV·엑셀·JSON 등)이 없으면 `data/`를 만들지 않는다. 기능이 데이터 파일을 읽어야 할 때만 사용자에게 확인하고 만든다.
- 테스트할 코드가 없으면(뼈대만 만든 경우 등) `tests/`를 만들지 않는다. 테스트를 실제로 작성할 때 `--with-tests`로 만든다.
- 스크립트는 기본으로 `tests/`를 만들지 않고, `--with-tests`를 붙이면 `tests/`와 빈 `tests/__init__.py`를 만든다. `data/`는 어떤 경우에도 만들지 않는다.
- 이미 있는 `data/`, `tests/`는 지우지 않는다. 안에 든 것이 없어도 그대로 두고 알리기만 한다.

## 파일 내용

router 말고 모든 파일은 파일 이름의 PascalCase 클래스와 기본 생성자만 둔다. (`abc_input_dto.py` → `AbcInputDto`)

```python
class AbcInputDto:

    def __init__(self):
        pass
```

`router/{f}_router.py`

```python
from fastapi import APIRouter

# 요청을 받아 유스케이스를 호출하고 응답을 돌려준다. 주소는 아직 만들지 않았다.
router = APIRouter()
```

## `__init__.py`

`backend/spokes` 아래 모든 폴더에 빈 `__init__.py`를 무조건 만든다. 단, `data/` 폴더와 그 아래 폴더(`data/derived_data` 등)에는 만들지 않는다. 스크립트는 대상에 대해 아래를 모두 채운다.

- `backend/spokes`와 대상 사이의 중간 폴더 (예: `backend/spokes/guest`)
- 대상 기능 폴더 자신과 위 구조의 모든 폴더 (중간 폴더 `inbound/`, `api/`, `v1/` 포함)
- 대상 안에 이미 있던 모든 폴더 (옛 `controller/` 등). `data/`와 그 아래, `__pycache__`, `.`으로 시작하는 폴더는 제외

## 실행 순서

1. `$ARGUMENTS`가 비어 있으면 실행하지 않고 경로를 묻는다.
2. 프로젝트 루트에서 실행한다.

   ```
   python .claude/skills/mu-clean/scripts/scaffold.py --target $ARGUMENTS
   ```

   - 기본 실행은 `tests/`를 만들지 않는다. 이미 있는 `tests/`는 `__init__.py`도 추가하지 않고 그대로 둔다.
   - 테스트를 작성할 때만 `--with-tests`를 붙인다. `tests/`와 빈 `tests/__init__.py`를 함께 만든다.

     ```
     python .claude/skills/mu-clean/scripts/scaffold.py --target backend/spokes/workspace/abc --with-tests
     ```

   - 출력에 `EMPTY    .../tests`가 나오면 테스트 파일이 없는 `tests/`가 있다는 뜻이다. 지우지 말고 목록만 알린다.

3. `ERROR:`가 나오면 그 내용을 그대로 알리고 멈춘다. 스크립트는 아래 경우 아무것도 만들지 않는다.
   - 대상 폴더가 없을 때 (사용자가 먼저 만들어야 한다)
   - 대상이 `backend/spokes` 밖이거나 `backend/spokes` 자신일 때
   - 기능 폴더 이름이 snake_case 영어가 아닐 때
4. 만든 파일을 `backend` 폴더에서 불러와 오류가 없는지 확인하고, 확인하면서 생긴 `__pycache__`는 지운다.

   ```
   python -c "import importlib; importlib.import_module('spokes.abc.use_cases.dtos.abc_input_dto'); print('OK')"
   ```

## 필수 규칙 (MUST)

- 스크립트로만 만든다. 손으로 파일을 추가로 만들거나 고치지 않는다.
- 이미 있는 파일은 내용이 비어 있어도 덮어쓰지 않는다. (스크립트가 `SKIPPED`로 남긴다)
- 폴더·파일을 지우거나 옮기거나 이름을 바꾸지 않는다. 패턴과 다른 기존 파일은 알리기만 한다.
- `backend/main.py`에 라우터를 등록하지 않는다. 연결 방법만 알려준다.
- 커밋과 푸시를 하지 않는다.

## 실행 후 보고

`CREATED`·`SKIPPED` 개수, 새로 만든 파일과 `__init__.py` 목록(길면 폴더별로 묶어서), 패턴과 다른 기존 파일, 불러오기 확인 결과를 짧게 알려준다. 라우터 연결 방법도 알려준다.

```python
from spokes.abc.adapter.inbound.api.v1.router.abc_router import router as abc_router
app.include_router(abc_router)
```
