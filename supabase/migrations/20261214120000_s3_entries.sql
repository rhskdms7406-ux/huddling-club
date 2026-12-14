-- S3. 직장인이 오늘 칸을 눌러 기분·상황을 고른다 (docs/slices.md)
-- 오늘 칸 기록 표(entries)와 카드 3장 고르기 함수(pick_cards), 보안 규칙(RLS)을 만든다.
-- 근거: docs/decisions.md 결정 3(한국 시간 자정), 4(칩), 5(입력 표, 사용자는 추가만), 6(고르기 규칙)

-- 오늘 칸 기록. 한 칸 채울 때마다 한 줄. (결정 5)
create table public.entries (
  id         uuid primary key default gen_random_uuid(),
  anon_id    uuid not null,                 -- 브라우저 익명 ID (결정 2)
  session_id uuid not null,                 -- 오늘 칸 채우기 ~ "잘했어요"를 묶는 ID (결정 13)
  day        date not null,                 -- 한국 날짜 (결정 3)
  emotions   text[] not null check (public.is_valid_emotions(emotions) and cardinality(emotions) <= 3),
  situation  text not null check (public.is_valid_situations(array[situation])),
  sutra_id   uuid not null references public.sutras (id),
  video_id   uuid not null references public.videos (id),
  idiom_id   uuid not null references public.idioms (id),
  created_at timestamptz not null default now(),
  unique (anon_id, day)                     -- 하루 1칸을 DB에서도 막는다
);

-- 카드 3장 고르기 (결정 6)
-- 카드 종류마다 1개씩, 아래 순서로 고른다. 사용 중(active)인 콘텐츠만 본다.
--   1) 이달에 받은 것은 뺀다. 남은 게 없으면 다시 쓴다.
--   2) 기분 하나라도 맞고 상황도 맞는 것 → 기분만 맞는 것 → 전체
--   3) 같은 순위 안에서는 무작위
-- 호출한 사람(사용자) 권한으로 실행되므로 RLS 때문에 active = false인 콘텐츠는 보이지 않는다.
create or replace function public.pick_cards(
  p_emotions         text[],
  p_situation        text,
  p_exclude_sutras   uuid[] default '{}',
  p_exclude_videos   uuid[] default '{}',
  p_exclude_idioms   uuid[] default '{}'
)
returns jsonb
language sql
volatile
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'sutra', (
      select to_jsonb(s) from public.sutras s
      where s.active
      order by s.id = any(coalesce(p_exclude_sutras, '{}')),
               (s.emotions && p_emotions and p_situation = any(s.situations)) desc,
               (s.emotions && p_emotions) desc,
               random()
      limit 1
    ),
    'video', (
      select to_jsonb(v) from public.videos v
      where v.active
      order by v.id = any(coalesce(p_exclude_videos, '{}')),
               (v.emotions && p_emotions and p_situation = any(v.situations)) desc,
               (v.emotions && p_emotions) desc,
               random()
      limit 1
    ),
    'idiom', (
      select to_jsonb(i) from public.idioms i
      where i.active
      order by i.id = any(coalesce(p_exclude_idioms, '{}')),
               (i.emotions && p_emotions and p_situation = any(i.situations)) desc,
               (i.emotions && p_emotions) desc,
               random()
      limit 1
    )
  )
$$;

-- 보안 규칙 (결정 5)
-- 사용자(publishable 키)는 entries에 추가만 한다. 읽기·수정·삭제는 정책이 없어서 막힌다.
-- 추가할 때도 날짜는 한국 시간으로 오늘이어야 한다(지난 날 칸을 채우지 못하게).
-- 운영자는 대시보드에서 읽는다.
alter table public.entries enable row level security;

create policy "사용자는 오늘 날짜로만 입력을 추가한다" on public.entries
  for insert to anon, authenticated
  with check (day = (now() at time zone 'Asia/Seoul')::date);

revoke all on public.entries from anon, authenticated;
grant insert on public.entries to anon, authenticated;

revoke all on function public.pick_cards(text[], text, uuid[], uuid[], uuid[]) from public;
grant execute on function public.pick_cards(text[], text, uuid[], uuid[], uuid[]) to anon, authenticated;
