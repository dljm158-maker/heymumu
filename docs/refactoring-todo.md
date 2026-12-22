# 클린 아키텍처 리팩토링 다음 단계

`/mu-refactoring`으로 MVC 파일을 파일째 옮긴 뒤(2026-12-22) 점검에서 나온 과제다.
실패가 아니라 다음에 나눌 부분이며, 아직 고치지 않았다. 기준 예시는 `backend/spokes/workspace/titanic`이다.

## 1. 의존 방향 (port 두기)

use_cases가 adapter를, domain이 바깥 계층을 직접 import한다. use_cases/ports에 port를 두고 adapter가 구현하게 바꾼다.

- [ ] titanic: `domain/entities/titanic_entity.py:6`이 `use_cases.dtos.titanic_input_dto`의 `TitanicDto`를 상속 (domain → use_cases)
- [ ] seoul: use_cases → adapter
  - `use_cases/interactors/allocation_interactor.py:2,3,4`
  - `use_cases/interactors/crime_interactor.py:7,17`
  - `use_cases/interactors/seoul_interactor.py:6,7,8,9`
  - `builder/allocation_builder.py:4`, `handler/constraint_handler.py:1`이 schema를 직접 import
- [ ] admin/mail: use_cases → adapter
  - `use_cases/interactors/admin_mail_interactor.py:16,17,18,19`
- [ ] admin/mail → shared/auth adapter 직접 사용
  - `adapter/inbound/api/v1/router/admin_router.py:7,8`
  - `use_cases/interactors/admin_mail_interactor.py:9,15`
- [ ] persona: `use_cases/interactors/saju_interactor.py:7` → schema
- [ ] feature: `use_cases/interactors/feature_interactor.py:11`, `use_cases/interactors/population_interactor.py:10` → adapter/outbound

## 2. titanic 정리

- [ ] 클래스 이름이 파일 이름과 다름: `titanic_entity.py`의 `TitanicModel`, interactor의 `ExtractService`·`PreprocessService`·`PredictService`·`TitanicService`, `titanic_input_dto.py`의 `TitanicDto`
- [ ] `use_cases/ports`의 이름 규칙이 섞임(`*_use_case.py`와 `*_port.py`), interactor가 ports를 상속하지 않아 ports가 쓰이지 않음
- [ ] `use_cases/interactors/extract_interactor.py`가 CSV를 직접 읽음 → adapter/outbound 후보. 4번 줄 주석의 `spokes/titanic/data`는 옛 경로(경로 값은 맞음)
- [ ] `test_titanic.py`가 `tests/` 밖에 있음

## 3. 옛 뼈대와 겹치는 파일

`/mu-clean` 이전에 만든 뼈대가 남아 같은 역할의 파일이 두 벌이다. 정리하기 전에 어느 쪽을 남길지 정한다.

- [ ] admin/mail, shared/auth, guest/persona: `adapter/<기능>_adapter.py`, `domain/<기능>_domain.py`, `use_cases/<기능>_use_case.py`, `domain/value_objects/`, `use_cases/ports/input/`·`output/`
- [ ] persona: `domain/vos/persona_value_object.py`와 `domain/value_objects/persona_value_object.py` (같은 파일 이름), `use_cases/ports/*_port.py`와 `use_cases/ports/input|output/`
- [ ] auth: `adapter/auth_adapter.py`(뼈대)와 `adapter/outbound/auth_adapter.py`(실제 코드)의 이름이 같음
- [ ] seoul: `use_cases/dtos/seoul_dto.py`가 input/output으로 나누기 전의 뼈대
- [ ] seoul: `adapter/inbound/api/v1/router/population_router.py`는 router 뼈대만 있고 주소가 없음(원래 빈 controller였음, `main.py`에 등록 안 됨)

## 4. 빠진 구조

- [ ] feature: adapter/inbound/agent, presenters, view_models, outbound/mappers·orm·repositories, domain 전체, use_cases/dtos·ports, tests가 없음

## 5. 섞인 파일 나누기

- [ ] auth `adapter/outbound/auth_adapter.py`: 관리자 판단(`get_admin_email`, `is_admin_email`) → domain
- [ ] auth `adapter/outbound/google_auth_adapter.py`: 쿠키 설정·삭제 → inbound 쪽
- [ ] admin `adapter/outbound/mail_adapter.py`: `run_terminal_test()` → tests 쪽

## 6. 디자인 패턴 폴더 (seoul)

- [ ] `strategy/` → `domain/strategies/` (배분 알고리즘 교체)
- [ ] `handler/` → domain (예산·공정성·제약 업무 규칙 검사)
- [ ] `builder/` → use_cases (handler를 조립해 배분 과정 진행)

## 7. 백엔드·프론트엔드 구동 점검에서 발견 (2026-12-22)

- [ ] titanic `GET /titanic/train`, `/titanic/test`, `/titanic/survivors`가 `null`을 돌려줌(리팩토링 전 `7c3647f`부터 `return None`). `/titanic/test`·`/titanic/survivors` 페이지는 이 API를 부르지 않고 빈 표만 보여 줌
- [ ] 프론트가 부르지 않는 백엔드 경로: `POST /seoul/allocation`, `POST /seoul/allocation-check`, `GET /feature`, `GET /login`. 쓸지 정리할지 정한다 (`GET /auth/google/callback`은 구글이 부르므로 정상, `POST /titanic`은 `/titanic` 페이지가 열릴 때 부름)
- [ ] `frontend/.env.local`에 `GOOGLE_MAP_API_KEY`가 있음. 프론트 코드에서는 쓰지 않고 `NEXT_PUBLIC_`이 아니라 브라우저로 나가지는 않지만, 비밀값은 백엔드 `.env`에만 두는 규칙과 맞지 않음
- [ ] `frontend/next.config.ts`에 Vite 시절의 `VITE_API_BASE_URL` 대체값이 남아 있음
- [ ] 로그인하지 않은 상태에서 모든 페이지가 `GET /api/auth/me`를 두 번 부르고 401을 받아 브라우저 콘솔에 "Failed to load resource"가 2줄씩 남음. 동작 문제는 없지만, 비로그인 상태를 401이 아닌 응답으로 돌려줄지 정한다
- [ ] `/cctv/analysis`를 `?view=` 없이 바로 열면 "찾는 그래프가 없습니다" 안내만 나옴(설계대로). 기본 그래프를 보여 줄지 정한다

## 8. 배포 (Vercel)

- [ ] 사주 완성 후 heymumu-saju의 Root Directory를 backend/spokes/guest/persona로 변경 (지금은 옛 `saju` 폴더를 가리켜서 `1f8b618` 이후 사주 배포가 실패함. 개발 중이라 그때까지 설정·배포는 건드리지 않음)
