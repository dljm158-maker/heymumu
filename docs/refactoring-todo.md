# 클린 아키텍처 리팩토링 다음 단계

## 이어서 하는 방법 (팀 공간 작업, 2026-12-23 기준)

1. 브랜치 `wip/2026-12-21`에서 `git status`와 `git log -5`를 본다. 오피스·사무실(ADR-4)은 `48a6798`로 커밋했고 `backup/office-2026-12-23` 브랜치에 올려 두었다. 1단계 "접속 권한과 이름"은 `fd59ab9`로 커밋했다. 9단계 "메일 번호로 로그인"은 사용자가 실제 메일로 확인해 `3eb1637`로 커밋했고, 2026-12-23에 `main`에 올려 배포했다. 10단계 "룸 입장 상태 공유"는 사용자가 두 계정으로 확인해 커밋했다. 커밋되지 않은 변경이 있으면 지우지 말고 그대로 이어 간다.
2. 이 문서의 9절 "다음 단계"와 10절 ADR-5를 읽는다. 앞의 결정과 다르면 ADR-5를 따른다.
3. 남은 단계를 사용자에게 먼저 알리고, 순서대로 한 단계씩 한다: ① 접속 권한과 이름(끝남) → 메일 번호 로그인(9단계, 끝남) → Supabase 메일 설정과 배포(끝남) → ② 룸 입장 상태 공유(10단계, 끝남) → ③ 역할별 기능. 단계가 끝날 때마다 멈추고 확인을 받는다.
4. DB를 바꿀 때는 표 설계와 SQL을 먼저 보여 주고 **승인을 받은 뒤** 실행하고, `docs/supabase-setup.sql`에 기록한다. ②의 SQL은 이미 실행했다.
5. push하지 않는다. `main`에 push하면 바로 배포된다. 배포하기 전에 아래 "사용자가 할 일"의 환경변수를 먼저 넣는다.

---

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

## 9. 팀원 로그인·팀 공간 작업 (진행 중, 브랜치 `wip/2026-12-21`)

나중에 사용자의 도메인에서 할 프로젝트를 위해 미리 만들어 두는 공간이다. 이번 범위는 **오피스와 사무실 공간을 완성하는 것까지**다. 푸시·배포는 하지 않았다.
팀원은 3팀 5명으로 고정이고, 프로젝트가 바뀌면 오피스에서 역할만 다시 고른다. (이유는 10절 ADR-5)

### 끝난 단계
- [x] 1단계 메일·관리자 API 보호: `203276c` (ADMIN_EMAIL 필수, 라우터 단위 `require_admin`)
- [x] 2단계 계획 승인
- [x] 3단계 팀원 로그인과 My Page: `64c7102` (명단에만 1회용 인증 메일, `/auth/confirm`, `/mypage` 비밀번호 설정, 공개 회원가입 닫음, 가짜 데이터 테스트 34건 통과)
- [x] 4단계 메일 관리 화면 `/mail`: `8071554` (팀원은 메일 API를 부르지 않음, 새 메일 잠금, 개수 숨김, [주소록] 버튼, 관리자 `?to=` 채우기)
- [x] 5단계 주소록: 백엔드 끝(`GET /address-book`, 관리자 전용 POST·PATCH·DELETE, `ADDRESS_BOOK_EXCLUDED_EMAILS`로 제외, CORS에 PATCH·DELETE 추가, 가짜 데이터 테스트 31건 통과). 화면 `/address-book`: 검색·팀 필터·복사·관리자 메일 링크·삭제 확인창. 코드는 wip 커밋 `9b0590f`에 있고, 2026-12-23에 타입·린트·빌드·기존 테스트와 사용자 화면 확인까지 마침
- [x] 피처 작업 관리자 전용 잠금(승인 7번, 2026-12-23): `/feature/upload`·`/feature/rows`에 `require_admin`(비로그인 401, 팀원 403), `/feature` 화면은 비로그인 → `/login`, 팀원 → `/mypage`, 런처의 "피처 작업" 아이콘은 관리자에게만. 테스트 `backend/spokes/Launcher/feature/tests/test_feature_access.py` 8건

### 공간 만들기 (6·7단계)
2026-12-23 계획 변경: 3D 라운지와 3팀 회의 공간을 따로 만들지 않고, 기존 AI Office 화면을 `/office`로 다시 쓴다. (이유는 10절 ADR-1)

- [x] 중단한 3D 라운지 코드 정리: 라운지 파일 4개 삭제, `frontend/components/admin/office/{office-room,office-scene,office-textures}.ts`는 커밋 상태로 되돌림. 백업은 프로젝트 밖 `meetmooai-backup-2026-12-23-101054-lounge`
- [x] 입장 규칙(2026-12-23, 사무실과 라운지를 따로 판단): 판단은 `MemberEntity.can_enter_office`·`can_enter_lounge`, 화면은 `MemberGuard space="office" | "lounge"`가 그 결과만 쓴다. 테스트 `backend/spokes/team/member/tests/test_office_access.py`

  | 상태 | `/office`, `/office/{id}`, `/office/rooms/{id}`, `/office/roles`, `/address-book` | `/mail` | `/lounge` | 메인 아이콘 | 로그인 후 |
  |---|---|---|---|---|---|
  | 관리자 | 들어감 | 들어감 | 들어감 | 관리자 페이지, 공용 라운지 | `/admin` |
  | 3팀 | 들어감 | `/office/roles`로 | 들어감 | 사무실, 공용 라운지 | `/office/roles` |
  | 비밀번호 설정 전 | `/mypage`로 | `/mypage`로 | `/mypage`로 | 없음 | `/mypage` |
  | 다른 팀 | `/`로 | `/`로 | 들어감 | 공용 라운지 | `/` |
  | 명단 밖 | `/`로 | `/login`으로 | `/`로 | 없음 | 로그인 안 됨 |
  | 비로그인 | `/login`으로 | `/login`으로 | `/login`으로 | 없음 | - |

  - `GET /address-book`도 사무실 규칙을 따라 다른 팀은 403. 메일 API는 전처럼 관리자만
  - 백엔드는 구글로 로그인한 회원을 모두 `/office/roles`로 보내고, 사무실에 못 들어가는 회원은 화면이 `/`로 한 번 더 보낸다. 다른 팀은 메인 화면의 아이콘으로 라운지에 들어간다
  - 비밀번호 설정 전에는 메인 화면을 포함한 모든 화면이 `/mypage`로 보낸다(로그인 화면은 제외)
- [x] 관리자 화면·사무실·라운지 상단 "홈" 버튼(로그인 유지). 팀원 화면에서 로그아웃하면 `/login`으로 나간다
- [x] 6단계 오피스와 사무실 분리(2026-12-23, 이유는 ADR-4)
  - 오피스(`/admin`의 AI Office): 역할 캐릭터 5명(아키텍트, 디벨로퍼 1, 디벨로퍼 2, 퍼블리셔, DBA)과 메일관리자. 역할 캐릭터를 누르면 머리 위에 "사무실로 이동"이 뜨고 그동안 멈춘다. 가운데 테이블은 `/lounge`로 간다. 3D가 안 되면 아래 목록에서 같은 순서로 쓴다
  - 사무실(`/office`): 룸 5개짜리 2D 평면도(12단계에서 3D로 바뀜). 고른 역할의 룸에 "역할-홍길동"이 보인다. 버튼은 "역할 바꾸기"와 헤더의 "홈"
  - 룸 페이지: `/office/rooms/{역할 id}`. 5개가 `components/office/room-view.tsx` 하나를 함께 쓴다. 작업 공간은 "준비 중"
  - 역할 이름, 하는 일, 룸 번호는 `frontend/lib/office-roles.ts` 한 곳. 이름은 `frontend/lib/office-member-name.ts`가 정한다(8단계에서 로그인한 사람의 이름으로 바꿈)
  - (10단계에서 서버 방식으로 바뀜) 고른 역할은 `sessionStorage`에만 있고(`lib/stores/office-role-store.ts`) 로그아웃하면 지운다. 표시용이며 권한 판단에 쓰지 않는다. 역할 없이 들어오면 "먼저 역할을 골라 주세요"
  - 화면에서만 뺀 것: 에이전트 12명과 중고거래 게시판. `/admin/{id}`, `/office/{id}` 페이지는 그대로 있다. 실제 기능이 있던 것은 프로듀서(`/admin/producer`, 페르소나 서비스와 사주 링크) 하나
  - `/office`에서 주소록, My Page, 메일 관리 버튼을 뺐다. 페이지는 그대로 있다
  - `/feature`에서 막힌 회원은 `/office/roles`(다른 팀은 이어서 `/`)로 간다
- [x] 7단계 `/lounge`(2026-12-23): 제목, "준비 중", My Page 버튼. 홈과 로그아웃은 상단 헤더
- [x] 8단계 접속 권한과 이름(2026-12-23, `fd59ab9`)
  - 확인: `users` 표의 team은 0팀 1명, 1팀 4명, 2팀 4명, 3팀 5명, 4팀 4명. 섞인 표기와 빈 이름·메일 없음. 3팀 여부는 백엔드가 이 값으로 판단한다
  - 역할을 고르는 오피스를 `/office/roles`에 만들었다. 관리자와 3팀이 함께 쓰고, `/admin`은 계속 관리자만 들어간다. "역할 바꾸기", "오피스로 가기", 메인 화면의 "사무실" 아이콘이 모두 여기로 온다
  - 메일관리자는 팀원에게 자물쇠와 함께 보이고 눌리지 않는다. `/mail` 화면은 관리자 전용이고, 메일 API는 전부터 관리자 전용이다. 팀원용 메일 화면(`member-mail-view.tsx`)은 지웠다
  - 이름표는 `users` 표의 이름이다. 관리자 메일은 `users` 표에 없어서, 백엔드가 환경변수 `ADMIN_MEMBER_EMAIL`(명단에 있는 관리자 본인의 메일)로 **이름만** 찾는다. 권한 판단에는 쓰지 않는다. 값이 없거나 찾지 못하면 로그인 계정 이름을 쓴다
  - 주소록 버튼은 My Page에 있다(사무실에 들어갈 수 있는 사람에게만). 팀원의 주소록에는 "메일 관리로" 대신 "My Page로"가 나온다
  - 테스트: `test_office_access.py`에 관리자 이름과 `ADMIN_MEMBER_EMAIL`이 권한을 주지 않는지를 추가
- [x] 9단계 메일 번호로 로그인(2026-12-23, 이유는 ADR-7)
  - 누가: `users` 표에 있는 사람은 모두 로그인한다. 명단 밖은 메일 번호, 비밀번호, 구글 로그인이 모두 막히고, 이미 로그인돼 있어도 다음 요청부터 막힌다
  - 흐름: 로그인 화면 "처음이거나 비밀번호를 잊었어요" → 메일 입력 → 같은 화면에 번호 입력 → `/mypage`에서 비밀번호 정하기 → 3팀은 `/office/roles`, 다른 팀은 `/`. 다음부터는 메일과 비밀번호로 로그인하고 같은 곳으로 간다
  - API: `POST /auth/code`(번호 요청), `POST /auth/code/verify`(번호 확인). 번호는 Supabase가 만들고 확인하며, 우리 DB와 로그에는 남기지 않는다
  - 처음 온 사람과 잊은 사람 모두 `/auth/v1/otp`를 쓴다. 그래서 **Magic Link 템플릿 하나만** 발송된다. 계정이 없으면 백엔드가 먼저 만들고 메일 인증 완료로 표시하므로 Confirm signup 템플릿은 쓰이지 않는다
  - 번호가 맞으면 Supabase 계정의 `app_metadata.password_set`을 false로 바꾼다. 그래서 비밀번호를 잊은 사람도 새 비밀번호를 정해야 다른 화면에 들어간다
  - 비밀번호를 정하면 지금 기기의 로그인은 그대로 두고 다른 기기만 로그아웃한다
  - 제한(`AuthConstant`): 다시 보내기 60초, 메일 하나로 한 시간에 요청 5번, 10분에 번호 확인 5번. 횟수는 서버 메모리에만 둔다(`login_code_limit_adapter.py`). Vercel에서 서버가 여러 대로 늘거나 다시 켜지면 따로 세므로, Supabase의 번호 확인 제한(서버 IP마다 한 시간 360번)과 함께 막는다
  - 번호 칸 수는 `AuthConstant.CODE_LENGTH`(6) 한 곳. **Supabase의 Email OTP Length와 같아야 한다.** 화면은 백엔드가 알려 준 칸 수를 그린다
  - Supabase는 틀린 번호와 만료된 번호를 같은 오류로 돌려줘서 안내 문구도 하나다
  - 지운 것: 메일 링크 API(`/auth/first-visit`, `/auth/forgot-password`, `/auth/email/confirm`), `/auth/confirm` 화면, `LOGIN_TEAMS`
  - 테스트: `test_login_access.py`. 메모리에 만든 가짜 Supabase만 쓰고 메일은 보내지 않는다
  - 사용자가 명단 메일로 번호 받기, 비밀번호 설정, 오피스 입장까지 로컬에서 확인했다

- [x] 10단계 룸 입장 상태 공유(2026-12-23, 이유는 ADR-8)
  - DB: 표 `office_room_entries`, 함수 `enter_office_room`, `sync_office_rooms`. SQL과 되돌리는 방법은 `docs/supabase-setup.sql`. **운영과 로컬이 같은 DB를 쓴다**
  - API(관리자와 3팀만): `POST /office-rooms/sync`(유지 신호와 상태 확인을 한 번에), `/office-rooms/enter`(입장과 역할 바꾸기, 찬 룸이면 409), `/office-rooms/leave`(로그아웃할 때). 응답은 `role_id`, `name`, `is_mine`뿐이다
  - 백엔드는 `backend/spokes/team/member`의 `office_room_*` 파일. 입장 규칙은 `can_enter_office`를 그대로 쓴다
  - 확인 주기(`frontend/lib/office-room-sync.ts`): 오피스와 사무실 화면 15초, 다른 탭·다른 화면·10분 자리 비움 60초. 입장, 역할 바꾸기, 탭으로 돌아오기, 다시 움직이기, 인터넷 연결 때는 바로 확인한다. 룸이 없고 오피스 화면도 아니면 쉰다
  - 실패하면 마지막 상태를 그대로 두고 15 → 30 → 60 → 120초로 늘려 다시 시도한다
  - 신호가 3분 끊기면 비워진다. 컴퓨터 절전이나 휴대폰에서 다른 앱을 볼 때도 브라우저가 멈추면 비워질 수 있다
  - Supabase 연결은 `supabase_client_adapter.py`에서 다시 쓴다. 요청마다 새로 연결하면 Vercel 무료 한도(한 달 계산 시간 4시간)를 넘기 때문이다. 자주 부르는 API를 더할 때도 이것을 쓴다
  - 예상 사용량(5명, 하루 8시간 내내 화면을 볼 때, 한 달 22일): 백엔드 실행 약 21만 번, CDN 약 42만 번(각 100만 번 한도), 계산 시간 약 1.2시간(4시간 한도, 내 컴퓨터에서 잰 추정값)
  - 테스트: `test_office_room.py`(가짜 Supabase). 동시 입장은 진짜 DB 함수로도 확인하고 시험 기록을 지웠다

- [x] 11단계 관리자 전용 게이머 에이전트(2026-12-23, 이유는 ADR-9)
  - 오피스의 디벨로퍼 1 옆자리에 게이머가 있다. 메일관리자처럼 "사무실로 이동" 없이, 관리자가 누르면 바로 `/admin/gamer`로 간다
  - 팀원에게는 자물쇠와 함께 보이고 눌리지 않는다. `/admin/gamer`는 관리자만 열고, `/office/gamer`는 팀원에게 "준비 중"만 보여 준다(`agents.config.ts`의 `adminOnly`)
- [ ] 12단계 게임 개발실과 날짜별 개발 보고서(2026-12-23, 코드는 끝, 아래 두 가지가 남음)
  - `/admin/gamer`가 게임 개발실이다. 보고서를 날짜별 메모로 보여 주고, 돋보기로 크게 보고 쓰레기통으로 지운다(확인창 있음)
  - 백엔드 `backend/spokes/admin/game_report`: `GET /game-reports`, `DELETE /game-reports/{날짜}`는 관리자 전용. `POST /game-reports`는 보고 루틴용이며 `GAME_REPORT_TOKEN`(32자 이상)이 맞아야 저장된다. 이 토큰으로 보거나 지울 수는 없다. 같은 날짜로 다시 저장하면 바뀐다
  - 테스트: `test_game_report.py`(가짜 Supabase)
  - [x] Supabase 표 `game_reports` 만들기(2026-12-23, 사용자 승인). 실행한 SQL과 취소 방법은 `docs/supabase-setup.sql`
  - [ ] `GAME_REPORT_TOKEN`을 백엔드 환경변수(로컬, Vercel)에 넣기. 그전에는 저장이 503으로 막힌다
  - [ ] 매일 아침 7시(한국 시간) 보고 루틴 만들기: 보고서는 관리자 메일로도 보내고 게임 개발실에도 저장한다. 게임 저장소 주소는 사용자가 나중에 알려 주기로 했다(그때까지 대기)

- [x] 12단계 3D 사무실(2026-12-23, 이유는 ADR-10)
  - `/office`를 2D 평면도에서 3D 사무실로 바꿨다. 위쪽 룸 1~3, 가운데 복도, 아래쪽 룸 4~5. 백엔드와 DB는 바꾸지 않았고 새 라이브러리도 없다(three.js)
  - 파일: `frontend/components/office/floor/`(layout 배치, model 룸과 소품, textures 그림, motion 캐릭터 상태, scene 화면), `office-floor.tsx`(배지·목록), `room-info-dialog.tsx`(룸 정보 창)
  - 캐릭터: 사람이 있는 룸은 앉아서 일하다가 가끔 스트레칭하고, 빈 룸은 계속 스트레칭한다. 내 캐릭터는 60초 입력이 없으면 일어난다. 마우스를 올리면 기지개를 켠다. 움직임은 화면 연출이다
  - 배지의 점은 서버가 알려 준 룸 상태다(초록은 사용 중, 회색은 비어 있음). 사람이 있으면 배지에 "퍼블리셔 - 홍길동"처럼 이름이 항상 보인다. 빈 룸을 누르면 정보 창에서 역할을 바꿀 수 있고, 다른 사람이 쓰는 룸은 볼 수만 있다
  - 확인: 가짜 로그인으로 상태·이름·전환·먼저 찬 룸·휴대폰·동작 줄이기, 기존 오피스 두 화면, 타입 검사·ESLint·빌드. 실제 계정으로는 아직 확인하지 않았다

- [x] 13단계 3D 라운지(2026-12-23, 이유는 ADR-11)
  - 역할을 고르던 오피스를 대형 탕비실·카페 라운지로 바꾸고 `/lounge`로 합쳤다. 옛 주소 `/office/roles`는 라운지로 보낸다(구글 로그인도 아직 이 주소로 돌아온다). `/admin`에도 같은 라운지가 보인다
  - 입장 규칙과 백엔드·DB는 그대로다. 사무실에 못 들어가는 다른 팀은 `/lounge`에서 전처럼 "준비 중"과 My Page 버튼을 본다
  - 역할 5명은 `canMoveToOffice: true`라서 누르면 "사무실로 이동"이 뜬다. 메일관리자와 게이머는 `false`이고, 관리자는 바로 그 화면으로, 팀원은 안내만 본다
  - 파일: `components/admin/office/`의 `office-layout.ts`(구역과 자리), `lounge-model.ts`(가구), `lounge-textures.ts`(그림), `agent-machine.ts`(움직임), `components/office/lounge-view.tsx`(화면)
  - 사무실의 "역할 바꾸기"와 라운지의 "공용 라운지"·My Page 버튼을 없앴다. 사무실에는 "라운지로 이동"만 있고, 라운지로 가도 내 룸은 그대로다
  - `/mypage`(비밀번호 바꾸기, 주소록)는 상단의 내 이름을 눌러 간다. 명단에 없는 방문자는 이름만 보인다
  - `/admin` 왼쪽의 기능 없는 메뉴(Dashboard, AI Agent, Content, Social Links, Settings)를 없앴다

- [x] 14단계 로그인과 문의 횟수 제한을 DB에서 세기(2026-12-23, 이유는 ADR-12. 실제 DB에 표와 함수를 만들었다)
  - 비밀번호 로그인: 메일 하나당 15분에 10번. 성공하면 지운다. Google 로그인과 로그인 번호는 따로라서 잠겨도 쓸 수 있다
  - 문의하기: 회신 메일 하나당 1시간에 5통, 전체 1분에 5통, 전체 하루 50통
  - 표가 없으면 비밀번호 로그인과 문의하기가 503으로 막힌다. 다른 DB로 옮길 때는 `docs/supabase-setup.sql` 맨 아래 SQL을 먼저 실행한다
  - 남은 문제: 로그인 번호의 횟수 제한(`login_code_limit_adapter.py`)은 아직 서버 메모리에 센다

### 다음 단계 (1번과 2번은 위 8·10단계로 끝남, 3번부터 하나씩)

**3. 역할별 기능**
- [ ] 역할마다 할 수 있는 일과 할 수 없는 일을 먼저 정하고 하나씩 추가한다

**마무리**
- [ ] 브레드크럼 `PAGE_LABELS`에 `/mypage`, `/lounge`, `/office`, `/office/roles`, `/office/rooms/{id}`, `/address-book`, `/mail` 추가
- [ ] 마지막 확인: 관리자/3팀/다른 팀/명단 밖/비로그인/비밀번호 설정 전 × 모든 화면·API 표, 팀원 응답에 메일 제목·내용·개수가 없는지 네트워크까지 확인, 관리자 로그인·메일 회귀 확인, "되는 것 / 안 되는 것 / 내가 할 일"로 보고

### 알려진 문제
- [x] 주소록 화면 깨짐: 코드가 아니라 개발 서버가 주소록 파일이 반영되지 않은 옛 CSS를 계속 보낸 것이 원인(주소록에서만 쓰는 클래스 24개 누락, 옛 CSS로 재현 확인). 2026-12-23 새로 만들어진 CSS에서는 정상. 왜 어제는 재시작해도 안 풀렸는지는 모름. 다시 생기면 개발 서버를 끄고 `frontend/.next/dev`를 지운 뒤 다시 켠다
- [ ] 사무실 3D 재디자인(13명, 이미지 #28 배치, `frontend/components/admin/office/*`, `agents.config.ts` 등)은 검사 통과했지만 따로 정식 커밋하지 않고 이번 wip 커밋에 함께 들어감
- [ ] Vercel에 `ADMIN_EMAIL`이 없으면 배포 후 관리자 로그인이 막힘(503/관리자 아님). 로컬 `backend/.env`에는 2026-12-23에 넣음
- [x] 주소록 502(42501): Supabase `users` 표에 `service_role` 권한이 없던 것이 원인. 2026-12-23 사용자 승인 후 부여. 실행한 SQL과 취소 방법은 `docs/supabase-setup.sql`
- [ ] 로그인·메일·주소록 테스트가 저장소에 없음(3·5단계의 "가짜 데이터 테스트"는 커밋되지 않았음). 2026-12-23에 임시 점검 20건은 통과. 저장소에 정식으로 넣을지 결정 필요
- [ ] 1~4단계 커밋과 이 wip 커밋은 아직 푸시하지 않음(푸시하면 바로 배포됨)

### 배포 주소 변경 확인 (2026-12-23, `NEXT_PUBLIC_API_BASE_URL` → `https://api.meetmooai.com`)
- 고칠 코드 없음: 옛 주소 `heymumu-backend.vercel.app`이 코드에 없고, CORS는 두 홈페이지 주소를 이미 허용하며, 쿠키와 로그인 복귀 주소는 백엔드 주소가 아니라 `https://www.meetmooai.com` 기준이다
- [ ] 이 값은 빌드할 때 들어가므로 프론트를 다시 배포해야 적용된다. 배포 후 관리자 로그인과 `/api/auth/me`를 확인한다

### 사용자가 할 일 (설정, Claude는 손대지 않음)
- Vercel 백엔드의 `ADMIN_MEMBER_EMAIL`은 넣었다(2026-12-23). 명단(`users` 표)에 있는 관리자 본인의 메일이다. **없으면 관리자는 룸에 들어갈 수 없고**, 이름도 구글 계정 이름으로 나온다
- 룸 상태 기능을 배포한 날 Vercel의 Usage 화면에서 Active CPU, Function Invocations, CDN Requests를 확인한다
- Vercel 백엔드 환경변수에 `ADMIN_EMAIL`, `ADDRESS_BOOK_EXCLUDED_EMAILS`, `SUPABASE_SECRET_KEY` 있는지 확인·추가 (로컬 `backend/.env`는 2026-12-23 완료)
- Supabase 메일 설정(2026-12-23 끝남). 다시 설정할 때 참고한다. SMTP가 없으면 Supabase 기본 메일은 Supabase 조직 멤버에게만 가서 팀원이 번호를 받을 수 없다
  - Authentication → Emails → SMTP Settings: Resend SMTP 연결
  - Authentication → Emails → Templates → **Magic Link**: 아래 "번호 메일 템플릿"으로 교체. 다른 템플릿은 쓰지 않는다
  - Authentication → Sign In / Providers → Email: Email OTP Length `6`, Email OTP Expiration `600`(10분), 비밀번호 최소 길이 10
  - Authentication → Rate Limits: 메일 발송 한도를 한 시간 `100`으로. SMTP를 연결하면 처음 한도가 한 시간 30통이라, 17명이 한 번씩은 되지만 여럿이 다시 보내면 넘을 수 있다
  - Resend의 하루 발송 한도도 확인한다. 관리자 메일 보내기와 한도를 함께 쓴다
  - Redirect URL은 구글 로그인용 `https://www.meetmooai.com/api/auth/google/callback`만 있으면 된다. `/auth/confirm`은 더는 쓰지 않는다
- `users` 표의 메일이 실제로 받는 메일인지 확인. 18개 모두 `gmail.com`이 아니고 도메인이 전부 다르다
- 참고: 공개 가입은 꺼 둔다. 팀원은 번호를 한 번 요청해 계정이 생긴 뒤에야 구글 로그인도 된다

번호 메일 템플릿 (제목: `[meetmooai] 로그인 번호`)

```html
<div style="max-width:440px;margin:0 auto;padding:32px 24px;font-family:'Apple SD Gothic Neo','Malgun Gothic',Arial,sans-serif;color:#171717;">
  <p style="margin:0 0 24px;font-size:15px;font-weight:700;">meetmooai</p>
  <h1 style="margin:0 0 12px;font-size:22px;">로그인 번호</h1>
  <p style="margin:0 0 20px;font-size:15px;line-height:1.6;">로그인 화면에 아래 번호를 입력하고 비밀번호를 정해 주세요.</p>
  <p style="margin:0 0 20px;padding:18px 0;border-radius:8px;background:#f4f4f5;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;">{{ .Token }}</p>
  <p style="margin:0;font-size:13px;line-height:1.6;color:#737373;">번호는 10분 동안 한 번만 쓸 수 있어요. 다른 사람에게 알려 주지 마세요.<br>직접 요청하지 않았다면 이 메일을 무시해 주세요.</p>
</div>
```

### 다음 할 일
1. 배포한 뒤 실제 팀원과 함께 다른 사람의 룸 표시와 "사용 중"을 확인한다 (관리자와 명단 계정은 같은 사람이라 두 계정으로는 볼 수 없다)
2. 배포한 날 Vercel 사용량을 확인한다
3. 위 "다음 단계" 3번(역할별 기능)에서 할 일을 정한다. 회의록과 채팅을 넣을 때는 남은 무료 한도를 먼저 계산한다

## 10. 사무실 설계와 결정 기록 (ADR)

- 입장: "관리자와 3팀"을 유지한다. 판단은 `backend/spokes/team/member/domain/entities/member_entity.py`의 `can_enter_office` 한 곳에 있고, 프론트엔드는 팀 이름을 비교하지 않고 백엔드가 준 결과만 쓴다. 라운지는 `can_enter_lounge`로 따로 판단한다.
- 역할: 아키텍트, 디벨로퍼 1, 디벨로퍼 2, 퍼블리셔, DBA. 룸 하나에 한 명이다.
- 프로젝트가 바뀌면 팀원이 오피스에서 역할만 다시 고른다. 프로젝트별 멤버 초대 기능과 그 DB 표는 만들지 않는다.
- 고른 역할은 룸 자리일 뿐이고, 누가 어느 룸에 있는지는 서버와 DB가 관리한다(ADR-8). 다른 권한 판단에는 쓰지 않는다.

### ADR-1. 기존 AI Office를 관리자와 3팀의 사무실로 다시 쓴다 (2026-12-23, 일부 대체됨: 화면 구성은 ADR-4, 메일관리자는 ADR-5)
- 결정: 새 3D 라운지를 만들지 않는다. 기존 AI Office 화면을 `/office`로 재사용하고, `/lounge`는 "준비 중" 페이지로 둔다.
- 입장 대상은 ADR-3에서 정한다.
- 결정: 입장 판단은 백엔드 한 곳에 두고, 주소를 직접 입력해도 같은 결과로 막는다.
- 결정: 사무실에 들어올 수 있다고 관리자 권한이 생기지는 않는다. `/admin` 화면과 관리자용 API는 계속 관리자만 쓰고, 3팀이 관리자 전용 캐릭터를 누르면 "준비 중"을 보여 준다. 그래서 3팀용 캐릭터 화면은 `/admin`을 열지 않고 `/office/{id}`에 따로 둔다.
- 이유: 같은 화면을 두 벌 만들지 않고, 나중에 입장 기준을 바꿀 때 한 곳만 고치기 위해서다.

### ADR-2. 입장은 관리자가 허용하고, 역할은 멤버가 고른다 (2026-12-23, 일부 대체됨: ADR-5. 역할만으로 권한이 생기지 않는다는 결정은 유지)
- 결정: 입장은 관리자가 허용하고, 역할은 멤버가 프로젝트마다 고른다. 한 사람이 여러 역할을, 한 역할을 여러 명이 맡을 수 있다.
- 결정: 역할 선택만으로 DB 변경, 배포, 삭제, 발송 권한은 생기지 않는다. 관리자 승인이 필요하다.
- 이유: 프로젝트마다 계정을 다시 설정하지 않으면서 공용 데이터를 보호하기 위해서다.

### ADR-3. 사무실과 공용 라운지는 별개의 공간이다 (2026-12-23, 대체됨: ADR-4)
- 결정: 사무실은 관리자와 3팀만, 라운지는 관리자와 명단 회원 모두 들어온다. 두 입장 여부는 백엔드 한 곳에서 서로 따로 판단한다.
- 결정: 서로 거치지 않는다. 사무실에 라운지 버튼을, 라운지에 사무실 버튼을 두지 않고 메인 화면의 아이콘으로 각각 들어간다.
- 결정: 주소록과 메일 관리 화면은 사무실에서 쓰는 도구로 보고 사무실 규칙을 따른다. 다른 팀은 화면과 주소록 API가 모두 막힌다.
- 이유: 라운지를 다른 팀에게 열어도 회원 메일 주소 같은 사무실 정보가 함께 열리지 않게 하고, 나중에 사무실 기준만 따로 바꾸기 위해서다.

### ADR-4. 오피스에서 역할을 고르고, 사무실의 룸으로 간다 (2026-12-23, 결정, ADR-3을 대체. 메일 화면과 역할 저장 방식은 ADR-5를 따름)
- 결정: 공간을 셋으로 나눈다. 오피스(역할을 고르는 곳, 지금은 `/admin`의 AI Office), 사무실(`/office`, 룸 5개), 공용 라운지(`/lounge`).
- 결정: 오피스의 가운데 테이블에서 라운지로 갈 수 있다. ADR-3의 "서로 거치지 않는다"를 대신한다. 사무실에는 여전히 라운지 버튼을 두지 않는다.
- 유지: ADR-3의 입장 규칙은 그대로다. 사무실은 관리자와 3팀, 라운지는 관리자와 명단 회원이고, 백엔드가 따로 판단한다. 주소록과 메일 관리 화면은 사무실 규칙을 따른다.
- (ADR-8로 대체) 결정: 고른 역할은 화면 표시용이다. 브라우저의 `sessionStorage`에만 두고 권한 판단에 쓰지 않는다. 누구나 브라우저에서 바꿀 수 있는 값이기 때문이다.
- 결정: 역할 선택 화면은 메일과 관리자 정보를 모르는 컴포넌트로 두고, 메일관리자는 관리자 화면에서만 끼워 넣는다. 나중에 팀원에게 그대로 열기 위해서다.
- 해결됨: 3팀이 역할을 고를 수 없던 문제는 `/office/roles`로 해결했다(ADR-6).

### ADR-5. 사무실은 3팀 5명이 역할만 바꿔 가며 쓰는 고정 공간이다 (2026-12-23, 결정. 메일관리자 제한과 룸 입장 상태 모두 구현됨)
- 결정: 팀원은 3팀 5명으로 고정하고 입장 규칙은 "관리자와 3팀"을 유지한다. 프로젝트별 멤버 초대 기능은 만들지 않는다. (ADR-2의 "프로젝트마다 허용"을 대체)
- 결정: 룸 하나에 한 명이다. (ADR-2의 "한 사람이 여러 역할, 한 역할에 여러 명"을 대체)
- 결정: 메일관리자는 관리자만 쓴다. 팀원에게는 보이지만 눌리지 않고, 메일 화면 주소와 API도 막는다. (팀원의 메일 화면 입장을 허용한 이전 결정과 ADR-1의 "준비 중" 표시를 대체)
- 결정: 룸 입장 상태는 서버가 관리한다. 동시에 골라도 한 명만 들어가야 하고 다른 팀원에게도 보여야 해서, 브라우저에만 두는 방식으로는 할 수 없다. (ADR-8로 구현. ADR-4의 "sessionStorage에만 둔다"를 대체)
- 유지: 역할을 골랐다고 DB 변경, 배포, 삭제, 발송 권한이 생기지 않는다. 역할별로 할 수 있는 일은 따로 정한다.
- 이유: 나중에 할 프로젝트를 위해 미리 만들어 두는 공간이고 쓰는 사람이 정해져 있어, 초대와 프로젝트 관리 기능이 필요 없다.

### ADR-6. 역할을 고르는 오피스는 `/admin`과 분리하고, 관리자 이름은 명단에서 찾는다 (2026-12-23, 결정)
- 결정: 관리자와 3팀이 함께 쓰는 오피스를 `/office/roles`에 둔다. `/admin`의 AI Office와 같은 컴포넌트를 쓰고, 메일관리자가 눌리는지만 다르다.
- 결정: 메일 화면(`/mail`, `/admin/mail-manager`)과 메일 API는 관리자만 쓴다. 주소록은 사무실 규칙(관리자와 3팀)을 따르고, 버튼은 My Page에 둔다.
- 결정: 관리자 이름은 `ADMIN_MEMBER_EMAIL`로 `users` 표에서 찾는다. 이름과 룸 자리의 주인(`users` 표의 번호)을 찾는 데만 쓰고, 관리자인지는 계속 `ADMIN_EMAIL`로만 판단한다.
- 이유: 관리자 계정의 메일이 명단에 없지만 DB 데이터는 바꾸지 않기로 했다. 이름이나 메일을 코드에 적지 않으려고 환경변수로 둔다.
- 주의: 관리자 계정과 명단 계정은 같은 사람이다. 룸은 하나만 쓴다(ADR-8).

### ADR-7. 명단 회원은 메일 번호로 처음 로그인하고 비밀번호를 정한다 (2026-12-23, 결정)
- 결정: `users` 표에 있는 사람은 모두 로그인할 수 있다. 3팀만 로그인하게 하려던 같은 날의 결정과 메일 링크 방식을 대체한다.
- 결정: 처음 왔거나 비밀번호를 잊은 사람은 메일로 받은 번호로 확인하고, 비밀번호를 정해야 다른 화면에 들어간다. 그다음부터는 메일과 비밀번호를 쓴다.
- 결정: 로그인하면 3팀은 오피스로, 다른 팀은 메인 화면으로 간다. 다른 팀은 공용 라운지만 쓰고, 메인 화면의 아이콘으로 들어간다.
- 결정: 번호는 Supabase의 이메일 OTP를 쓴다. 직접 만들거나 DB에 저장하지 않는다.
- 결정: 명단에 없는 메일에도 같은 안내를 보여 준다.
- 유지: 관리자는 구글로 로그인하고 `ADMIN_EMAIL`로만 판단한다. 관리자 메일에는 번호를 보내지 않는다.
- 이유: 명단의 메일이 모두 구글 메일이 아니어서 구글 로그인에 기댈 수 없다. 번호는 메일을 다른 기기에서 열어도 쓸 수 있고, 메일 검사 프로그램이 링크를 먼저 열어 못 쓰게 되는 문제가 없다.

### ADR-8. 룸 입장 상태는 DB에 두고 화면이 주기적으로 확인한다 (2026-12-23, 결정)
- 결정: 룸 하나에 한 명, 한 사람에 룸 하나를 DB 표의 키로 보장한다. 룸은 로그인 계정이 아니라 `users` 표의 번호로 잡아서, 관리자 계정과 명단 계정이 룸 하나를 함께 쓰고 나중에 들어온 쪽으로 옮긴다.
- 결정: WebSocket 서버를 두지 않고 화면이 15초마다 확인한다. Vercel에서는 연결을 계속 열어 둘 수 없다. 회의록과 채팅을 넣을 여유를 남기려고 8초 대신 15초로 했다.
- 결정: 3분 동안 신호가 없으면 비운다. 늦게 온 신호가 비워진 룸을 되살리지 않고, 역할을 다시 골라야 한다.
- 결정: 관리자를 명단에서 찾지 못하면 룸에 들어가지 못하게 한다. 누구의 룸인지 알 수 없기 때문이다.
- 결정: 룸 역할은 다른 권한 판단에 쓰지 않는다.
- 대체: ADR-4의 "역할을 브라우저의 `sessionStorage`에만 둔다".
- 알아 둘 점: 한 기기에서 로그아웃하면 같은 사람이 다른 기기에서 쓰던 룸도 비워진다.

### ADR-12. 횟수 제한은 DB에서 세고, 세지 못하면 막는다 (2026-12-23, 결정)
- 이유: 서버 메모리에 세면 서버가 새로 켜지거나 여러 대일 때 처음부터 다시 센다.
- 결정: 로그인은 접속 위치(IP)가 아니라 메일로 센다. OWASP도 계정 기준을 권하고, 우리 구조에서는 백엔드가 방문자의 IP를 믿을 수 있게 받는지 확인되지 않았다.
- 기준값: Microsoft Entra와 Auth0의 기본값 10번, OWASP ASVS 상한 계정당 시간당 100번, Drupal 문의 기능 기본값 1시간 5통. 15분과 하루 50통(Resend 무료 한도 100통의 절반)은 우리가 정했다.
- 결정: 메일 주소는 저장하지 않고 서버 비밀값으로 바꾼 값만 남긴다.

### ADR-11. 역할을 고르는 곳은 라운지 하나다 (2026-12-23, 결정, ADR-4의 공간 구분과 ADR-6의 `/office/roles`를 대체)
- 결정: 오피스와 공용 라운지를 따로 두지 않는다. 라운지에서 역할을 골라 사무실로 가고, 사무실에서는 버튼 하나로 바로 라운지로 돌아온다.
- 결정: 입장 규칙은 바꾸지 않는다. 역할을 고르는 화면은 사무실에 들어갈 수 있는 사람(백엔드의 `can_enter_office`)에게만 보인다.
- 결정: 라운지로 돌아가도 룸을 비우지 않는다. 다른 역할을 고르거나 로그아웃할 때 바뀐다.

### ADR-10. 사무실은 3D로 보여 주고 라운지로 바로 갈 수 있다 (2026-12-23, 결정, ADR-4의 라운지 버튼 결정을 대체)
- 결정: 사무실 제목 옆에 "라운지로 이동" 버튼을 둔다. ("역할 바꾸기"는 ADR-11에서 없앴다) 입장 규칙은 그대로 백엔드가 판단한다.
- 결정: 룸을 누르면 바로 이동하지 않고 정보 창을 연다. 여기서 빈 역할로 바꾸거나 룸으로 들어간다.
- 결정: 초록 점은 실제로 사람이 있는 룸에만 켠다. 캐릭터는 빈 룸에도 있으므로, 점까지 모두 켜면 접속 중으로 잘못 보인다.

### ADR-9. 게이머는 관리자만 쓰는 에이전트다 (2026-12-23, 결정)
- 결정: 클로드 듀엣에서 진행하는 게임 개발을 맡는 게이머를 오피스에 둔다. 메일관리자와 같은 규칙을 쓰고, 룸 역할 5개에는 넣지 않는다.
- 주의: `agents.config.ts`의 소개 글은 브라우저가 받는 파일에 들어가므로 비밀 내용을 적지 않는다. 실제 게임 자료를 연결할 때는 백엔드 API에 `require_admin`을 붙인다.
- 결정: 게이머는 팀원 화면에서 숨기지 않는다. 메일관리자처럼 자물쇠로 보이고 관리자만 들어간다.
- 결정: 보고 루틴은 관리자로 로그인하지 않고 저장만 할 수 있는 토큰을 쓴다. 토큰이 새어 나가도 보고서를 읽거나 지우거나 다른 API를 쓸 수 없다.
