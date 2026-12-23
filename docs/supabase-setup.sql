-- Supabase(meetmooai)에서 직접 실행한 SQL 기록.
-- 새 SQL을 실행하면 날짜, 이유, 취소 방법을 함께 아래에 추가한다.
-- 키, 회원 이름, 메일은 적지 않는다.

-- ------------------------------------------------------------
-- 2026-12-23: 백엔드(service_role)에 public.users 접근 권한 부여
-- 이유: service_role에 표 권한이 하나도 없어서 주소록 API와 팀원 로그인의 명단 확인이
--       "permission denied for table users"(42501)로 실패했다.
--       SELECT는 명단 조회, INSERT·UPDATE·DELETE는 관리자 주소록 관리,
--       UPDATE는 로그인 시각(last_login_at) 기록에 쓴다.
-- 영향: 표 구조와 데이터는 그대로다. RLS는 켜 둔 채이고, anon·authenticated에는 권한을 주지 않는다.
-- ------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.users TO service_role;

-- 취소할 때만 아래 줄의 주석을 풀어 실행한다. (실행하면 주소록과 팀원 로그인이 막힌다)
-- REVOKE SELECT, INSERT, UPDATE, DELETE ON public.users FROM service_role;
