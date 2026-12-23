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

-- ------------------------------------------------------------
-- 2026-12-23: 사무실 룸 입장 상태 표와 함수 추가
-- 이유: 누가 어느 룸에 있는지 서로의 화면에 보여 준다. 룸 하나에 한 명, 한 사람에 룸 하나를 DB가 보장한다.
--       last_seen_at이 3분 지나면 빈 룸으로 본다. 이름과 메일은 저장하지 않는다.
-- 영향: public.users는 이름을 읽기만 한다. (표를 묶는 외래 키도 넣지 않았다)
--       anon·authenticated는 새 표와 함수를 쓸 수 없고, 백엔드(service_role)만 쓴다.
-- 확인: 트랜잭션 안에서 시험하고 취소한 뒤 실행했다. 동시에 고르는 경우는 실행한 뒤 확인하고 시험 기록을 지웠다.
-- ------------------------------------------------------------
begin;

create table public.office_room_entries (
  role_id text primary key
    check (role_id in ('architect', 'developer-1', 'developer-2', 'publisher', 'dba')),
  member_id bigint not null unique,
  entered_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.office_room_entries enable row level security;
revoke all on table public.office_room_entries from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.office_room_entries to service_role;

-- 입장 또는 역할 바꾸기. 들어갔으면 true, 다른 사람이 있으면 false (이때 원래 룸은 그대로 둔다)
create function public.enter_office_room(p_member_id bigint, p_role_id text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- 동시에 고르면 한 명씩 차례로 처리한다
  perform pg_advisory_xact_lock(hashtext('public.office_room_entries'));

  delete from public.office_room_entries
  where last_seen_at < clock_timestamp() - interval '3 minutes';

  if exists (
    select 1 from public.office_room_entries
    where role_id = p_role_id and member_id <> p_member_id
  ) then
    return false;
  end if;

  insert into public.office_room_entries (role_id, member_id, entered_at, last_seen_at)
  values (p_role_id, p_member_id, clock_timestamp(), clock_timestamp())
  on conflict (member_id) do update
    set role_id = excluded.role_id,
        entered_at = excluded.entered_at,
        last_seen_at = excluded.last_seen_at;
  return true;
end;
$$;

-- 유지 신호와 상태 확인을 한 번에. 이미 비워진 룸을 되살리지는 않는다
create function public.sync_office_rooms(p_member_id bigint)
returns table (role_id text, name text, is_mine boolean)
language sql
volatile
security invoker
set search_path = ''
as $$
  update public.office_room_entries as e
  set last_seen_at = clock_timestamp()
  where e.member_id = p_member_id
    and e.last_seen_at >= clock_timestamp() - interval '3 minutes';

  select e.role_id, coalesce(u.name, ''), e.member_id = p_member_id
  from public.office_room_entries as e
  join public.users as u on u.id = e.member_id
  where e.last_seen_at >= clock_timestamp() - interval '3 minutes';
$$;

revoke all on function public.enter_office_room(bigint, text) from public, anon, authenticated;
revoke all on function public.sync_office_rooms(bigint) from public, anon, authenticated;
grant execute on function public.enter_office_room(bigint, text) to service_role;
grant execute on function public.sync_office_rooms(bigint) to service_role;

commit;

-- 취소할 때만 아래 줄의 주석을 풀어 실행한다. (룸 상태를 쓰는 코드를 먼저 되돌린 뒤에 실행한다)
-- begin;
-- drop function if exists public.sync_office_rooms(bigint);
-- drop function if exists public.enter_office_room(bigint, text);
-- drop table if exists public.office_room_entries;
-- commit;

-- ------------------------------------------------------------
-- 2026-12-23: 게임 개발 보고서 표 추가
-- 이유: 게임 개발실의 날짜별 개발 보고서를 저장한다. 하루에 하나이고, 같은 날짜로 다시 저장하면 바뀐다.
-- 영향: 새 표 하나만 만들었다. 기존 표와 데이터는 그대로다.
--       anon·authenticated는 쓸 수 없고, 백엔드(service_role)만 쓴다.
-- 확인: 백엔드에서 읽기만 확인했다(0건). 저장, 덮어쓰기, 삭제는 실제 DB에서 아직 시험하지 않았다.
-- ------------------------------------------------------------
begin;

create table public.game_reports (
  report_date date primary key,
  body text not null check (char_length(body) between 1 and 20000),
  created_at timestamptz not null default now()
);

alter table public.game_reports enable row level security;
revoke all on table public.game_reports from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.game_reports to service_role;

commit;

-- 취소할 때만 아래 줄의 주석을 풀어 실행한다. (저장된 보고서가 모두 지워진다)
-- drop table if exists public.game_reports;
