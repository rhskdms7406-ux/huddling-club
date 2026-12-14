-- RLS 점검 후 정책 보강 (2026-12-16)
-- RLS는 끄지 않는다. 표 권한(사용자는 entries·events에 추가만, 콘텐츠는 읽기만)도 그대로다.
-- 추가 정책의 "무엇을 넣을 수 있나"만 PRD·decisions.md에 맞게 좁힌다.
--
-- 점검에서 찾은 것 (사용자 공개 키로 직접 확인):
--   1. entries: 사용자가 video_replacements · failed_video_ids · created_at을 마음대로 넣을 수 있었다.
--      → "안 뜬 영상" 목록을 꾸며 운영자가 멀쩡한 영상을 끄게 만들 수 있다.
--      결정 5: 사용자가 남기는 것은 익명 ID · 날짜 · 기분 · 상황 · 콘텐츠 ID 3개 · 만든 시각뿐이다.
--      바꾼 횟수·안 뜬 영상은 replace_video 함수(S6)만 고친다.
--   2. entries: "사용 안 함" 콘텐츠 ID로도 줄을 넣을 수 있었다.
--      결정 8: 사용자는 "사용 여부 = 켜짐"인 콘텐츠만 본다.
--   3. events: payload 모양을 확인하지 않아, 지표 계산을 깨는 값을 넣을 수 있었다.
--      결정 13 · slices.md S8: 이벤트 종류마다 함께 넣는 값이 정해져 있다.

-- 1·2. entries 추가 정책 -------------------------------------------------------
drop policy if exists "사용자는 오늘 날짜로만 입력을 추가한다" on public.entries;

create policy "사용자는 오늘 날짜로, 사용 중인 콘텐츠로만 입력을 추가한다"
  on public.entries
  for insert
  to anon, authenticated
  with check (
    -- 오늘(한국 시간)만 (결정 3)
    day = (now() at time zone 'Asia/Seoul')::date
    -- 만든 시각은 지금 (꾸미지 못하게)
    and created_at between now() - interval '1 minute' and now() + interval '1 minute'
    -- 영상 바꾸기 기록은 처음 상태로만. 이후는 replace_video(S6)만 고친다.
    and video_replacements = 0
    and failed_video_ids = '{}'
    -- 사용 중인 콘텐츠만 (결정 8)
    -- videos에도 video_id(유튜브 ID) 칸이 있어서, 넣는 줄의 칸은 entries.로 분명히 적는다.
    and exists (select 1 from public.sutras s where s.id = entries.sutra_id and s.active)
    and exists (select 1 from public.videos v where v.id = entries.video_id and v.active)
    and exists (select 1 from public.idioms i where i.id = entries.idiom_id and i.active)
  );

-- 3. events payload 모양 -----------------------------------------------------
-- 종류마다 정해진 칸만, 정해진 모양으로. (결정 13, slices.md S8)
create or replace function public.is_valid_event_payload(p_type text, p_payload jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p_payload) = 'object' and case p_type
    -- 피드 열기: 이달에 채운 칸 수
    when 'feed_open' then
      (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) = array['filled']
      and jsonb_typeof(p_payload -> 'filled') = 'number'
      and (p_payload ->> 'filled')::numeric between 0 and 31
    -- 오늘 칸 채우기: 기분(1~3개), 상황
    when 'fill_today' then
      (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) = array['emotions', 'situation']
      and jsonb_typeof(p_payload -> 'emotions') = 'array'
      and jsonb_array_length(p_payload -> 'emotions') between 1 and 3
      and public.is_valid_emotions(array(select jsonb_array_elements_text(p_payload -> 'emotions')))
      and jsonb_typeof(p_payload -> 'situation') = 'string'
      and public.is_valid_situations(array[p_payload ->> 'situation'])
    -- 카드 보임: 순서(1~3), 종류(순서에 맞게), 콘텐츠 ID
    when 'card_view' then
      (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) = array['content_id', 'kind', 'order']
      and (p_payload ->> 'order', p_payload ->> 'kind') in (('1', 'sutra'), ('2', 'video'), ('3', 'idiom'))
      and (p_payload ->> 'content_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    -- 지난 칸 열기: 그 칸의 날짜
    when 'past_open' then
      (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) = array['day']
      and (p_payload ->> 'day') ~ '^\d{4}-\d{2}-\d{2}$'
    -- 영상 오류: 안 뜬 영상 ID
    when 'video_error' then
      (select array_agg(k order by k) from jsonb_object_keys(p_payload) k) = array['video_id']
      and (p_payload ->> 'video_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    -- 함께 넣는 값이 없는 이벤트
    when 'done' then p_payload = '{}'::jsonb
    when 'feel_better' then p_payload = '{}'::jsonb
    when 'past_month_open' then p_payload = '{}'::jsonb
    else false
  end
$$;

revoke all on function public.is_valid_event_payload(text, jsonb) from public;
grant execute on function public.is_valid_event_payload(text, jsonb) to anon, authenticated;

drop policy if exists "사용자는 이벤트를 추가만 한다" on public.events;

create policy "사용자는 정해진 모양의 이벤트를 지금 시각으로 추가만 한다"
  on public.events
  for insert
  to anon, authenticated
  with check (
    created_at between now() - interval '1 minute' and now() + interval '1 minute'
    and coalesce(public.is_valid_event_payload(type, payload), false)
  );
