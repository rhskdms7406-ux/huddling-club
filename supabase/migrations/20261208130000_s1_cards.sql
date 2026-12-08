-- S1. 운영자가 카드 콘텐츠를 넣는다 (docs/slices.md)
-- 카드 3종(영상·구절·고민) 테이블, 승인된 고민만 보여 주는 뷰, 보안 규칙(RLS)을 만든다.
-- 근거: docs/decisions.md 결정 1(운영자는 대시보드), 5(감정 태그), 8(고민 상태), 15(카드 정보)

-- 감정 태그는 아래 8개 중 1개 이상만 허용한다. (결정 3, 5)
create or replace function public.is_valid_emotions(e text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select e is not null
     and cardinality(e) >= 1
     and e <@ array['좌절','분노','체념','무기력','불안','자책','외로움','초조함']::text[]
$$;

-- 카드 1: 유튜브 영상 (공식 계정 쇼츠 임베드만 쓴다)
create table public.videos (
  id           uuid primary key default gen_random_uuid(),
  youtube_id   text not null,
  channel_name text not null,
  emotions     text[] not null check (public.is_valid_emotions(emotions)),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

-- 카드 3: 책 구절 (저작권이 끝난 책, 한두 문장)
create table public.quotes (
  id         uuid primary key default gen_random_uuid(),
  text       text not null check (char_length(text) between 1 and 200),
  author     text not null,
  book       text not null,
  translator text not null default '운영자',
  emotions   text[] not null check (public.is_valid_emotions(emotions)),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- 카드 2: 비슷한 사람의 고민 (설문 고민 + 사용자가 남긴 고민)
create table public.worries (
  id          uuid primary key default gen_random_uuid(),
  text        text not null check (char_length(text) between 1 and 100),
  emotions    text[] not null check (public.is_valid_emotions(emotions)),
  source      text not null check (source in ('survey', 'user')),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  anon_id     uuid,
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 사용자에게는 승인된 고민의 문장·감정·날짜만 보여 준다. 누가 썼는지(anon_id)는 뺀다.
-- 뷰는 소유자 권한으로 실행되므로, 사용자가 worries 테이블을 직접 읽지 못해도 이 뷰는 읽을 수 있다.
create view public.public_worries as
  select id, text, emotions, created_at
  from public.worries
  where status = 'approved';

-- 보안 규칙: 사용자(publishable 키 = anon)는 읽기만, 운영자는 대시보드에서 전부 (결정 1)
alter table public.videos  enable row level security;
alter table public.quotes  enable row level security;
alter table public.worries enable row level security;

create policy "사용자는 사용 중인 영상만 읽는다"
  on public.videos for select
  to anon, authenticated
  using (is_active);

create policy "사용자는 사용 중인 구절만 읽는다"
  on public.quotes for select
  to anon, authenticated
  using (is_active);

-- worries에는 사용자용 정책을 두지 않는다. → 사용자는 worries를 직접 읽거나 바꿀 수 없다.
-- (사용자가 고민을 남기는 추가 권한은 S2에서 만든다.)

-- 권한을 명시한다. 사용자는 영상·구절·공개 고민을 읽기만 한다.
revoke all on public.videos, public.quotes, public.worries, public.public_worries from anon, authenticated;
grant select on public.videos, public.quotes to anon, authenticated;
grant select on public.public_worries to anon, authenticated;
