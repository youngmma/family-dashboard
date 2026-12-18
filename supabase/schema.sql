-- 가족 대시보드 스키마 (Supabase / PostgreSQL)
-- 사용법: Supabase 프로젝트 > SQL Editor 에 이 파일 전체를 붙여넣고 Run.
-- 그 다음 seed.sql 을 같은 방법으로 실행하세요.
--
-- 접근 모델 (초안): 앱은 로그인이 없고 anon key 로 접근합니다.
-- anon key 는 원래 공개되는 키이며, 실제 잠금은 앱의 가족 PIN + 비밀 주소(토큰)가 담당합니다.
-- 가족 전용 소규모 앱을 전제로 한 정책이므로, 공개 서비스로 확장하지 마세요.

create table if not exists public.menus (
  id bigint generated always as identity primary key,
  menu_date date not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.weekday_schedules (
  id bigint generated always as identity primary key,
  child text not null check (child in ('yerin','ian')),
  weekday int not null check (weekday between 1 and 7),  -- 1=월 ... 7=일
  time_label text not null default '',
  title text not null,
  category text not null default 'routine' check (category in ('study','routine')),
  points int not null default 0 check (points between 0 and 20),
  minutes int not null default 0 check (minutes between 0 and 600),  -- 연습 타이머 시간(분). 0이면 타이머 없음
  time_required boolean not null default false,  -- 타이머 시간 확인: 켜면 정해진 시간을 채워야 체크 가능 + 시작·마침 보고
  sort int not null default 0
);

create table if not exists public.tasks (
  id bigint generated always as identity primary key,
  child text not null check (child in ('yerin','ian')),
  task_date date not null,
  title text not null,
  points int not null default 0 check (points between 0 and 20),
  minutes int not null default 0 check (minutes between 0 and 600),  -- 연습 타이머 시간(분). 일과표에서 복사됨
  time_required boolean not null default false,  -- 타이머 시간 확인 (일과표에서 복사됨)
  started_at timestamptz,  -- 타이머 시작 시각 (시간 확인 항목만 기록)
  ended_at timestamptz,    -- 체크한 순간의 마침 시각 (시간 확인 항목만 기록)
  status text not null default 'todo' check (status in ('todo','pending','done')),
  source text not null default 'schedule' check (source in ('schedule','input','manual')),
  time_label text not null default '',
  created_at timestamptz not null default now(),
  unique (child, task_date, title)
);

create table if not exists public.point_ledger (
  id bigint generated always as identity primary key,
  child text not null check (child in ('yerin','ian')),
  task_id bigint references public.tasks(id) on delete set null,
  points int not null check (points > 0),  -- 적립만 기록. 차감 행은 만들지 않습니다.
  created_at timestamptz not null default now()
);

create table if not exists public.payouts (
  id bigint generated always as identity primary key,
  child text not null check (child in ('yerin','ian')),
  points_redeemed int not null check (points_redeemed >= 0),
  cash_amount numeric(10,2) not null default 0,
  bonus_amount numeric(10,2) not null default 0,
  paid_at timestamptz not null default now(),
  note text not null default ''
);

-- 부모 조정: point_ledger 는 적립 전용(points > 0)이라 차감을 넣을 수 없어 별도 테이블로 분리.
-- points 양수=보너스, 음수=차감. 0은 불가. reason 은 부모가 UI에서 필수로 입력합니다.
create table if not exists public.adjustments (
  id bigint generated always as identity primary key,
  child text not null check (child in ('yerin','ian')),
  points int not null check (points <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.deadlines (
  id bigint generated always as identity primary key,
  title text not null,
  due_date date not null,
  created_at timestamptz not null default now()
);

-- 부모님 말씀: 부모 모드에서 아빠/엄마가 쓰는 한 줄 코멘트. 보드에는 작성자별 최신 1개씩만 표시.
create table if not exists public.parent_notes (
  id bigint generated always as identity primary key,
  author text not null check (author in ('dad','mom')),
  body text not null,
  created_at timestamptz not null default now()
);

-- 오늘 일정: 날씨 타일 오른쪽 절반에 표시. 데이터는 별도 동기화가 채웁니다.
create table if not exists public.day_events (
  id bigint generated always as identity primary key,
  event_date date not null,
  title text not null,
  start_label text not null default '',
  all_day boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- 장보기·준비물 리스트 (v42): 보드 오른쪽 기둥의 리스트 섹션. 체크는 온 가족(PIN 없음), 추가·수정·삭제는 부모 모드.
create table if not exists public.list_items (
  id bigint generated always as identity primary key,
  section text not null check (section in ('shopping','prep')),
  title text not null,
  done boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
-- 체크한 항목은 그날 자정에 사라집니다 (앱이 done_at이 어제 이전인 완료 항목을 지움).
alter table public.list_items add column if not exists done_at timestamptz;

-- 아이들 한마디 (v42): 부모님 말씀 타일 아래에 아이가 직접 남기는 말. 보드에서 PIN 없이 쓰고 지웁니다 (최대 50자는 앱에서 강제).
create table if not exists public.kid_messages (
  id bigint generated always as identity primary key,
  author text not null check (author in ('yerin','ian')),
  text text not null,
  created_at timestamptz not null default now()
);

-- 오늘의 사진: 자정 임포트가 날짜별 한 행을 채웁니다 (값은 이미지 data URI 또는 빈 값).
-- 지갑 사진은 그날 이 사진을 우선 쓰고, 사진 모드는 이 사진들을 먼저 보여줍니다.
create table if not exists public.daily_photos (
  date text primary key,
  yerin text not null default '',
  ian text not null default '',
  couple text not null default '',
  family text not null default '',
  slides jsonb
);
-- v48 마이그레이션: 사진은 Storage URL로 저장하고, 하루 12장 중 추가분은 slides 배열에 담습니다.
alter table public.daily_photos add column if not exists slides jsonb;

create index if not exists idx_tasks_date on public.tasks (task_date, child);
create index if not exists idx_menus_date on public.menus (menu_date);
create index if not exists idx_ledger_child on public.point_ledger (child);
create index if not exists idx_adjustments_child on public.adjustments (child);
create index if not exists idx_parent_notes_created on public.parent_notes (created_at desc);
create index if not exists idx_day_events_date on public.day_events (event_date, sort);
create index if not exists idx_list_items_section on public.list_items (section, sort, id);
create index if not exists idx_kid_messages_created on public.kid_messages (created_at desc);

-- RLS: 켜되, 가족 전용 앱 전제로 anon 전체 허용 정책을 초안으로 둡니다.
-- 앱 레벨 PIN/토큰이 실제 게이트입니다. 민감한 데이터는 이 DB에 넣지 마세요.
alter table public.menus enable row level security;
alter table public.weekday_schedules enable row level security;
alter table public.tasks enable row level security;
alter table public.point_ledger enable row level security;
alter table public.payouts enable row level security;
alter table public.adjustments enable row level security;
alter table public.deadlines enable row level security;
alter table public.parent_notes enable row level security;
alter table public.day_events enable row level security;
alter table public.daily_photos enable row level security;
alter table public.list_items enable row level security;
alter table public.kid_messages enable row level security;

do $$
declare t text;
begin
  foreach t in array array['menus','weekday_schedules','tasks','point_ledger','payouts','adjustments','deadlines','parent_notes','day_events','daily_photos','list_items','kid_messages'] loop
    execute format('drop policy if exists family_all on public.%I', t);
    execute format('create policy family_all on public.%I for all to anon using (true) with check (true)', t);
  end loop;
end $$;

-- 테이블 권한: RLS 정책과 별개로 anon 롤에 GRANT 가 필요합니다 (없으면 401).
grant usage on schema public to anon;
grant select, insert, update, delete on public.menus, public.weekday_schedules, public.tasks, public.point_ledger, public.payouts, public.adjustments, public.deadlines, public.parent_notes, public.day_events, public.daily_photos, public.list_items, public.kid_messages to anon;
grant usage, select on all sequences in schema public to anon;

-- ────────────────────────────────────────────────────────────────
-- 마이그레이션 (v33, 연습 타이머): 이미 만든 DB에는 아래 두 줄만 실행하면 됩니다.
-- 앱은 이 컬럼이 없어도 깨지지 않게 방어되어 있어, 적용 전까지는 타이머만 안 보입니다.
alter table public.weekday_schedules add column if not exists minutes int not null default 0 check (minutes between 0 and 600);
alter table public.tasks add column if not exists minutes int not null default 0 check (minutes between 0 and 600);

-- 마이그레이션 (v36, 타이머 시간 확인): 아래 네 줄을 실행하면 됩니다.
-- 앱은 이 컬럼이 없어도 깨지지 않게 방어되어 있습니다.
alter table public.weekday_schedules add column if not exists time_required boolean not null default false;
alter table public.tasks add column if not exists time_required boolean not null default false;
alter table public.tasks add column if not exists started_at timestamptz;
alter table public.tasks add column if not exists ended_at timestamptz;

-- 마이그레이션 (v42, 장보기·준비물 리스트 + 아이들 한마디): 위쪽 list_items / kid_messages 의
-- create table 문과, 두 테이블에 대한 RLS enable·family_all 정책·GRANT만 실행하면 됩니다.
-- 앱은 테이블이 없어도 깨지지 않게 방어되어 있어, 적용 전까지는 해당 섹션만 비어 보입니다.

-- 앱 설정 (v57): 찬송 플레이리스트 등 key-value 설정
create table if not exists public.app_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
drop policy if exists app_settings_anon_select on public.app_settings;
drop policy if exists app_settings_anon_insert on public.app_settings;
drop policy if exists app_settings_anon_update on public.app_settings;
drop policy if exists app_settings_anon_delete on public.app_settings;
create policy app_settings_anon_select on public.app_settings for select to anon using (true);
create policy app_settings_anon_insert on public.app_settings for insert to anon with check (true);
create policy app_settings_anon_update on public.app_settings for update to anon using (true) with check (true);
create policy app_settings_anon_delete on public.app_settings for delete to anon using (true);
