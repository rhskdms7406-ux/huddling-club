-- S1. Claude가 찾은 경전·영상·사자성어가 DB에 들어간다 (docs/slices.md)
-- 카드 3장(경전 → 영상 → 사자성어)의 콘텐츠 표 3개와 보안 규칙(RLS)을 만든다.
-- 근거: docs/decisions.md 결정 1(운영자는 대시보드), 4(기분·상황 칩), 8(콘텐츠 표), 9(영상 종류)
-- 데이터는 content/*.csv → scripts/import-content.mjs → supabase/seed.sql 로 넣는다.

-- 기분 태그: 아래 9개 중 1개 이상 (결정 4)
create or replace function public.is_valid_emotions(e text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select e is not null
     and cardinality(e) >= 1
     and e <@ array['좌절','분노','체념','무기력','불안','막막함','자책','외로움','초조함']::text[]
$$;

-- 상황 태그: 아래 8개 중 0개 이상 (결정 4)
create or replace function public.is_valid_situations(s text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select s is not null
     and s <@ array['일·직장','시험·취업','관계','건강','돈·미래','이별·상실','잠 못 드는 밤','그냥']::text[]
$$;

-- 카드 1: 불교 경전 한 문장
create table public.sutras (
  id           uuid primary key default gen_random_uuid(),
  sentence     text not null check (char_length(sentence) between 1 and 200),
  plain        text not null check (char_length(plain) between 1 and 200),  -- 한 줄 쉬운 풀이
  source       text not null,            -- 경전 이름·장 (예: 법구경 33)
  original_ref text not null unique,     -- 원문 위치 (예: dhp33). 다시 넣을 때 기준
  author       text not null,
  translator   text not null,            -- 옮긴 사람
  license      text not null,            -- 이용 조건
  emotions     text[] not null check (public.is_valid_emotions(emotions)),
  situations   text[] not null default '{}' check (public.is_valid_situations(situations)),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- 카드 2: 명언·명대사 영상 (공식 계정 임베드만, 결정 9)
create table public.videos (
  id         uuid primary key default gen_random_uuid(),
  platform   text not null check (platform in ('youtube_shorts', 'youtube_longform', 'instagram_reels')),
  url        text not null,
  video_id   text not null,
  channel    text not null,
  title      text not null,
  speaker    text,
  start_sec  int check (start_sec >= 0),  -- 롱폼만: 명언 구간
  end_sec    int check (end_sec > start_sec),
  emotions   text[] not null check (public.is_valid_emotions(emotions)),
  situations text[] not null default '{}' check (public.is_valid_situations(situations)),
  topics     text[] not null default '{}',
  verified   text,                        -- 언제 어떻게 확인했는지
  note       text,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  unique (platform, video_id)
);

-- 카드 3: 사자성어
create table public.idioms (
  id         uuid primary key default gen_random_uuid(),
  idiom      text not null unique,
  hanja      text not null,
  meaning    text not null check (char_length(meaning) between 1 and 200),  -- 직접 쓴 뜻풀이
  meaning_by text not null,
  topic      text,
  emotions   text[] not null check (public.is_valid_emotions(emotions)),
  situations text[] not null default '{}' check (public.is_valid_situations(situations)),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

-- 보안 규칙: 사용자(publishable 키)는 사용 중인 콘텐츠를 읽기만 한다.
-- 넣고 고치는 일은 마이그레이션·시드(Claude)와 대시보드(운영자)에서만 한다. (결정 1, 8)
alter table public.sutras enable row level security;
alter table public.videos enable row level security;
alter table public.idioms enable row level security;

create policy "사용자는 사용 중인 경전만 읽는다" on public.sutras
  for select to anon, authenticated using (active);
create policy "사용자는 사용 중인 영상만 읽는다" on public.videos
  for select to anon, authenticated using (active);
create policy "사용자는 사용 중인 사자성어만 읽는다" on public.idioms
  for select to anon, authenticated using (active);

revoke all on public.sutras, public.videos, public.idioms from anon, authenticated;
grant select on public.sutras, public.videos, public.idioms to anon, authenticated;
