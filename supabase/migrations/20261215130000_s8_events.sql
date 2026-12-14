-- S8: 행동 기록 (slices.md S8, decisions.md 결정 13)
--
-- 모든 이벤트에 익명 ID · 세션 ID · 시각을 붙인다.
-- 세션 ID는 피드를 열 때 브라우저가 만든다(탭이 살아 있는 동안 같은 값). 2026-12-15 결정.
-- 사용자는 추가만 할 수 있다. 읽기·수정·삭제는 막는다. 운영자는 대시보드 SQL로 읽는다.

create table public.events (
  id         uuid primary key default gen_random_uuid(),
  anon_id    uuid not null,
  session_id uuid not null,
  type       text not null check (type in (
    'feed_open',        -- 피드 열기: { filled }
    'fill_today',       -- 오늘 칸 채우기: { emotions, situation }
    'card_view',        -- 카드 보임: { order, kind, content_id }
    'done',             -- "잘했어요" 도착
    'feel_better',      -- "조금 나아졌어요"
    'past_open',        -- 지난 칸 열기 (S9): { day }
    'past_month_open',  -- 지난 달 피드 열기 (S10)
    'video_error'       -- 영상이 안 떠서 바꿈 (S6): { video_id }
  )),
  payload    jsonb not null default '{}'::jsonb
    check (jsonb_typeof(payload) = 'object' and pg_column_size(payload) <= 2048),
  created_at timestamptz not null default now()
);

-- 지표 계산용: 세션별, 익명 ID별로 시간 순서대로 본다.
create index events_session_idx on public.events (session_id, created_at);
create index events_anon_idx on public.events (anon_id, created_at);

-- 권한: 사용자는 추가만. 시각은 서버가 정한다(지금으로부터 1분 안만 허용).
alter table public.events enable row level security;

create policy "사용자는 이벤트를 추가만 한다"
  on public.events
  for insert
  to anon, authenticated
  with check (created_at between now() - interval '1 minute' and now() + interval '1 minute');

revoke all on public.events from anon, authenticated;
grant insert on public.events to anon, authenticated;
