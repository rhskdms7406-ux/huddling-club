-- S6: 영상이 안 뜨면 같은 기분의 다른 영상으로 바꾼다. (slices.md S6, decisions.md 결정 9)
--
-- 사용자는 entries를 직접 고칠 수 없다(S3: 추가만).
-- 대신 replace_video 함수 하나로만 "오늘 내 줄의 영상"을 하루 2번까지 바꿀 수 있다.

-- 1. 오늘 몇 번 바꿨는지, 어떤 영상이 안 떴는지 남긴다.
--    안 뜬 영상은 다시 고르지 않는다. 운영자는 이 목록을 보고 영상을 active = false로 바꾼다.
--    (S8 events 표가 생기면 video_error 이벤트로도 남긴다.)
alter table public.entries
  add column video_replacements smallint not null default 0
    check (video_replacements between 0 and 2),
  add column failed_video_ids uuid[] not null default '{}';

-- 2. 영상 다시 고르기 + 오늘 줄 고치기를 한 번에 한다.
--    - 오늘(한국 시간) 같은 익명 ID 줄만
--    - 안 뜬 영상이 지금 그 줄의 영상일 때만 (아무 영상이나 바꾸지 못하게)
--    - 하루 2번까지
--    - 고르는 규칙은 S3와 같다: 기분+상황 → 기분 → 전체, 이달에 받은 영상은 뒤로.
--      안 뜬 영상은 아예 빼고, 오류를 알려 주지 못하는 릴스도 뺀다(유튜브만).
--    security definer: 함수 안에서만 entries를 고칠 수 있게 한다. 사용자 권한은 그대로다.
create or replace function public.replace_video(
  p_anon_id uuid,
  p_failed_video uuid,
  p_exclude_videos uuid[] default '{}'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_entry public.entries%rowtype;
  v_failed uuid[];
  v_new public.videos%rowtype;
begin
  select * into v_entry
  from public.entries e
  where e.anon_id = p_anon_id and e.day = v_today
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_entry');
  end if;
  if v_entry.video_id is distinct from p_failed_video then
    return jsonb_build_object('ok', false, 'reason', 'not_current');
  end if;
  if v_entry.video_replacements >= 2 then
    return jsonb_build_object('ok', false, 'reason', 'limit');
  end if;

  v_failed := array_append(v_entry.failed_video_ids, p_failed_video);

  select * into v_new
  from public.videos v
  where v.active
    and v.platform in ('youtube_shorts', 'youtube_longform')
    and not (v.id = any (v_failed))
  order by
    v.id = any (coalesce(p_exclude_videos, '{}')),
    (v.emotions && v_entry.emotions and v_entry.situation = any (v.situations)) desc,
    (v.emotions && v_entry.emotions) desc,
    random()
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'none_left');
  end if;

  update public.entries
  set video_id = v_new.id,
      video_replacements = v_entry.video_replacements + 1,
      failed_video_ids = v_failed
  where id = v_entry.id;

  return jsonb_build_object(
    'ok', true,
    'replacements', v_entry.video_replacements + 1,
    'video', jsonb_build_object(
      'id', v_new.id,
      'platform', v_new.platform,
      'url', v_new.url,
      'video_id', v_new.video_id,
      'channel', v_new.channel,
      'title', v_new.title,
      'speaker', v_new.speaker,
      'start_sec', v_new.start_sec,
      'end_sec', v_new.end_sec
    )
  );
end;
$$;

-- 3. 권한: 사용자는 이 함수만 부를 수 있다. entries 표 권한(추가만)은 그대로 둔다.
revoke all on function public.replace_video(uuid, uuid, uuid[]) from public;
grant execute on function public.replace_video(uuid, uuid, uuid[]) to anon, authenticated;
