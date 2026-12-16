---
name: mu-mvc
description: "백엔드에 새 기능의 MVC 폴더와 빈 data 폴더, __init__ 까지만 있는 뼈대 파일을 만드는 명령어"
argument-hint: "<기능 이름> (예: cctv)"
disable-model-invocation: true
---

# mu-mvc

기능 이름: $ARGUMENTS

`backend/<기능 이름>`에 아래의 MVC 기본 구조를 만든다. 기능 구현은 하지 않는다.
구조와 내용은 이 문서를 기준으로 하고, 다른 기능 폴더를 보고 바꾸지 않는다.

## 치환 변수

| 변수 | 형식 | 예 |
|---|---|---|
| `{{feature}}` | snake_case | `cctv`, `bus_stop` |
| `{{Feature}}` | PascalCase | `Cctv`, `BusStop` |

## 만들 파일

```
backend/{{feature}}/
  controller/
    {{feature}}_controller.py
  data/                       (빈 폴더)
  model/
    __init__.py               (빈 파일)
    {{feature}}_model.py
  service/
    __init__.py               (빈 파일)
    {{feature}}_service.py
```

`controller/{{feature}}_controller.py`

```python
from fastapi import APIRouter

# 요청을 받아 서비스를 호출하고 응답을 돌려준다. 주소는 아직 만들지 않았다.
router = APIRouter()
```

`model/{{feature}}_model.py`

```python
# 데이터 구조를 정의한다.
class {{Feature}}Model:

    def __init__(self):
        pass
```

`service/{{feature}}_service.py`

```python
# 데이터를 읽고 계산·가공한다.
class {{Feature}}Service:

    def __init__(self):
        pass
```

## 실행 순서

1. 기능 이름이 비어 있으면 만들지 않고 사용자에게 묻는다. 한글 이름은 알맞은 영어 이름으로 바꾸고 알려준다.
2. `backend/{{feature}}`가 이미 있는지, 그 안에 무엇이 있는지 확인한다.
3. 위 파일을 변수만 치환해서 만든다.
4. `backend` 폴더에서 아래 명령으로 불러오기 오류가 없는지 확인한다.

   ```
   python -c "import {{feature}}.controller.{{feature}}_controller, {{feature}}.model.{{feature}}_model, {{feature}}.service.{{feature}}_service; print('OK')"
   ```

## 필수 규칙 (MUST)

- `__init__.py`는 `model`과 `service`에만 만든다. `controller`에는 만들지 않는다.
- `data`는 빈 폴더로 만든다. 안에 아무 파일도 넣지 않는다. 이미 있으면 내용을 건드리지 않는다.
- 클래스는 반드시(MUST) `__init__`까지만 만든다. 메서드, 필드, API 주소, 예시 데이터를 추가하지 않는다.
- 같은 이름의 파일이 이미 있으면 덮어쓰지 않고 사용자에게 묻는다.
- `backend/main.py`에 라우터를 등록하지 않는다. 연결 방법만 알려준다.
- 위 목록에 없는 폴더와 파일은 사용자가 요청할 때만 만든다.
- 다른 기능의 코드와 의존성을 수정하지 않는다.
- 커밋과 푸시를 하지 않는다.

## 실행 후 보고

만든 파일과 폴더 목록, 불러오기 확인 결과, 나중에 `main.py`에 연결하는 방법을 짧게 알려준다.

```python
from {{feature}}.controller.{{feature}}_controller import router as {{feature}}_router
app.include_router({{feature}}_router)
```
