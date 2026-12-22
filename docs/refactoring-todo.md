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

## 9. 팀원 로그인·팀 공간 작업 (2026-12-22 중단, 브랜치 `wip/2026-12-21`)

승인된 계획(1~9번 추천안)대로 1→7단계를 순서대로 진행 중. 푸시·배포는 하지 않았다.

### 끝난 단계
- [x] 1단계 메일·관리자 API 보호: `203276c` (ADMIN_EMAIL 필수, 라우터 단위 `require_admin`)
- [x] 2단계 계획 승인
- [x] 3단계 팀원 로그인과 My Page: `64c7102` (명단에만 1회용 인증 메일, `/auth/confirm`, `/mypage` 비밀번호 설정, 공개 회원가입 닫음, 가짜 데이터 테스트 34건 통과)
- [x] 4단계 메일 관리 화면 `/mail`: `8071554` (팀원은 메일 API를 부르지 않음, 새 메일 잠금, 개수 숨김, [주소록] 버튼, 관리자 `?to=` 채우기)
- [~] 5단계 주소록: 백엔드 끝(`GET /address-book`, 관리자 전용 POST·PATCH·DELETE, `ADDRESS_BOOK_EXCLUDED_EMAILS`로 제외, CORS에 PATCH·DELETE 추가, 가짜 데이터 테스트 31건 통과). 화면 `/address-book`은 동작(검색·팀 필터·복사·관리자 메일 링크·삭제 확인창·비어 있을 때 안내·권한별 이동)하지만 아래 레이아웃 문제가 남음. wip 커밋에 포함

### 남은 단계
- [ ] 5단계 마무리: 주소록 레이아웃 수정 → ESLint·tsc·빌드·화면 확인 → 정식 커밋
- [ ] 6단계 라운지 `/lounge`: 오피스와 같은 3D 스타일(소파·낮은 테이블·커피바·식물·큰 창·따뜻한 조명·게시판 "○○님, 환영합니다"/팀/담당), 버튼(메일 관리·주소록·My Page·로그아웃), 3팀·관리자에게만 "3팀 회의 공간" 문, 3D가 안 되면 2D 대체 화면
- [ ] 7단계 3팀 회의 공간 `/office`: 3D 오피스 재사용 + 회의 테이블·의자 5개·화이트보드, 3팀·관리자만(`GET /spaces/office` 403), 관리자 메뉴·메일 정보 없음, 라운지로 돌아가기. 관리자 기존 대시보드는 그대로
- [ ] `/feature/upload`, `/feature/rows` 관리자 전용으로 잠그기 (승인 7번)
- [ ] 브레드크럼 `PAGE_LABELS`에 `/mypage`, `/lounge`, `/office`, `/address-book`, `/mail` 추가
- [ ] 마지막 확인: 관리자/3팀/다른 팀/명단 밖/비로그인/비밀번호 설정 전 × 모든 화면·API 표, 팀원 응답에 메일 제목·내용·개수가 없는지 네트워크까지 확인, 관리자 로그인·메일 회귀 확인, "되는 것 / 안 되는 것 / 내가 할 일"로 보고

### 알려진 문제
- [ ] 주소록 화면: 개발 서버(`npm run dev`)에서 새 파일 `address-book-view.tsx`의 Tailwind 클래스 일부(`grid-cols-[1fr_1.6fr_80px_1fr_auto]`, `max-[760px]:hidden`, 검색 아이콘 `absolute`/`left-3` 등)가 CSS에 안 들어가 표 칸이 세로로 쌓이고 검색 아이콘이 글자와 겹침. 배포용 빌드(`npm run build`) CSS에는 들어 있음. 개발 서버 재시작·브라우저 캐시 끄기로도 그대로였음 → 원인 확인 필요(클래스 작성 방식 또는 개발 서버 스캔 문제)
- [ ] 사무실 3D 재디자인(13명, 이미지 #28 배치, `frontend/components/admin/office/*`, `agents.config.ts` 등)은 검사 통과했지만 따로 정식 커밋하지 않고 이번 wip 커밋에 함께 들어감
- [ ] 로컬 `backend/.env`와 Vercel에 `ADMIN_EMAIL`이 없어서 `203276c` 이후 관리자 로그인이 막힘(503/관리자 아님). 사용자가 넣어야 함
- [ ] 1~4단계 커밋과 이 wip 커밋은 아직 푸시하지 않음(푸시하면 바로 배포됨)

### 사용자가 할 일 (설정, Claude는 손대지 않음)
- `backend/.env`와 Vercel 백엔드 환경변수에 `ADMIN_EMAIL`, `ADDRESS_BOOK_EXCLUDED_EMAILS` 추가
- Supabase: Resend SMTP 연결, Magic Link·Reset Password 메일 템플릿을 `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=magiclink`(재설정은 `type=recovery`)로 변경, Redirect URL에 `http://127.0.0.1:5173/auth/confirm`·`https://www.meetmooai.com/auth/confirm` 추가, 비밀번호 최소 길이 10, 공개 가입 끄기
- 참고: 공개 가입을 끄면 팀원은 "처음 오셨나요?"로 계정이 생긴 뒤에야 구글 로그인도 됨

### 내일 처음 할 일
1. `git log --oneline -6`으로 wip 커밋 확인, `/mu-back`·`/mu-front`로 서버 켜기
2. 주소록 레이아웃 문제 원인 찾기 → 고치고 5단계 확인·정식 커밋
3. 6단계 라운지부터 이어서 진행
