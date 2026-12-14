"use server";

// "오늘 칸 채우기" 서버 함수 (slices.md S3 서버, decisions.md 결정 3, 5, 6)
// 서버 함수는 누구나 POST로 부를 수 있으므로 들어온 값을 모두 다시 확인한다.
// (node_modules/next/dist/docs/app/guides/data-security.md "Validating client input")
import { EMOTIONS, MAX_EMOTIONS, SITUATIONS } from "@/lib/choices";
import { createSupabase } from "@/lib/supabase";
import { recordEvent } from "@/lib/record-event";
import { dayKey, kstToday, type Cards, type Video } from "@/lib/feed";

export type FillTodayInput = {
  anonId: string;
  sessionId: string; // S8: 피드를 열 때 브라우저가 만든 세션 ID

  emotions: string[];
  situation: string;
  exclude: { sutras: string[]; videos: string[]; idioms: string[] };
};

export type FillTodayResult =
  | { ok: true; day: string; sessionId: string; cards: Cards }
  | { ok: false; reason: "invalid" | "already_filled" | "failed"; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuidList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 62 && v.every((x) => typeof x === "string" && UUID.test(x));

export async function fillToday(input: FillTodayInput): Promise<FillTodayResult> {
  // 1. 기분·상황 값이 공통 값 안에 있는지 확인한다.
  const emotions = Array.isArray(input?.emotions) ? [...new Set(input.emotions)] : [];
  const valid =
    typeof input?.anonId === "string" &&
    UUID.test(input.anonId) &&
    typeof input?.sessionId === "string" &&
    UUID.test(input.sessionId) &&
    emotions.length >= 1 &&
    emotions.length <= MAX_EMOTIONS &&
    emotions.every((e) => (EMOTIONS as readonly string[]).includes(e)) &&
    (SITUATIONS as readonly string[]).includes(input?.situation) &&
    isUuidList(input?.exclude?.sutras) &&
    isUuidList(input?.exclude?.videos) &&
    isUuidList(input?.exclude?.idioms);
  if (!valid) {
    return { ok: false, reason: "invalid", message: "기분 1~3개와 상황 1개를 골라 주세요." };
  }

  // 2. 한국 시간으로 오늘 날짜를 정한다. (결정 3)
  const day = dayKey(kstToday());
  const supabase = createSupabase();

  // 3. 경전·영상·사자성어를 1개씩 고른다. (결정 6)
  const picked = await supabase.rpc("pick_cards", {
    p_emotions: emotions,
    p_situation: input.situation,
    p_exclude_sutras: input.exclude.sutras,
    p_exclude_videos: input.exclude.videos,
    p_exclude_idioms: input.exclude.idioms,
  });
  const cards = picked.data as Cards | null;
  if (picked.error || !cards?.sutra || !cards?.video || !cards?.idiom) {
    return { ok: false, reason: "failed", message: "카드를 고르지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }

  // 4. entries에 한 줄을 넣는다. 오늘 이미 채웠으면 (anon_id, day) UNIQUE 때문에 거절된다.
  const sessionId = input.sessionId;
  const inserted = await supabase.from("entries").insert({
    anon_id: input.anonId,
    session_id: sessionId,
    day,
    emotions,
    situation: input.situation,
    sutra_id: cards.sutra.id,
    video_id: cards.video.id,
    idiom_id: cards.idiom.id,
  });
  if (inserted.error) {
    if (inserted.error.code === "23505") {
      return { ok: false, reason: "already_filled", message: "오늘 칸은 이미 채웠어요. 하루에 1칸만 채울 수 있어요." };
    }
    return { ok: false, reason: "failed", message: "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }

  // S8: 오늘 칸 채우기 이벤트 (기분, 상황)
  await recordEvent(input.anonId, sessionId, "fill_today", { emotions, situation: input.situation });

  return { ok: true, day, sessionId, cards: pickFields(cards) };
}

// 브라우저에 돌려줄 칸만 남긴다. (태그·이용 조건 같은 운영용 칸은 빼고)
function pickFields(c: Cards): Cards {
  const { id, sentence, plain, source, author, translator } = c.sutra;
  const v = c.video;
  const { idiom, hanja, meaning } = c.idiom;
  return {
    sutra: { id, sentence, plain, source, author, translator },
    video: {
      id: v.id,
      platform: v.platform,
      url: v.url,
      video_id: v.video_id,
      channel: v.channel,
      title: v.title,
      speaker: v.speaker,
      start_sec: v.start_sec,
      end_sec: v.end_sec,
    },
    idiom: { id: c.idiom.id, idiom, hanja, meaning },
  };
}

// ---------------------------------------------------------------------------
// S6: 영상이 안 뜨면 같은 기분의 다른 영상으로 바꾼다. (slices.md S6, decisions.md 결정 9)
// 고르기와 오늘 줄 고치기는 DB 함수 replace_video 하나로 한다.
// (오늘 · 같은 익명 ID 줄만, 안 뜬 영상이 지금 그 줄의 영상일 때만, 하루 2번까지)

export type ReplaceVideoInput = { anonId: string; sessionId: string; failedVideoId: string; exclude: string[] };
export type ReplaceVideoResult =
  | { ok: true; video: Video; replacements: number }
  | { ok: false; reason: "invalid" | "no_entry" | "not_current" | "limit" | "none_left" | "failed" };

export async function replaceVideo(input: ReplaceVideoInput): Promise<ReplaceVideoResult> {
  const valid =
    typeof input?.anonId === "string" &&
    UUID.test(input.anonId) &&
    typeof input?.sessionId === "string" &&
    UUID.test(input.sessionId) &&
    typeof input?.failedVideoId === "string" &&
    UUID.test(input.failedVideoId) &&
    isUuidList(input?.exclude);
  if (!valid) return { ok: false, reason: "invalid" };

  // S8: 안 뜬 영상을 "영상 오류" 이벤트로 남긴다. 운영자가 보고 "사용 안 함"으로 바꾼다.
  await recordEvent(input.anonId, input.sessionId, "video_error", { video_id: input.failedVideoId });

  const { data, error } = await createSupabase().rpc("replace_video", {
    p_anon_id: input.anonId,
    p_failed_video: input.failedVideoId,
    p_exclude_videos: input.exclude,
  });
  if (error || !data) return { ok: false, reason: "failed" };

  const result = data as { ok: boolean; reason?: string; video?: Video; replacements?: number };
  if (!result.ok || !result.video) {
    const reason = result.reason;
    return {
      ok: false,
      reason: reason === "no_entry" || reason === "not_current" || reason === "limit" || reason === "none_left" ? reason : "failed",
    };
  }
  return { ok: true, video: result.video, replacements: result.replacements ?? 1 };
}
