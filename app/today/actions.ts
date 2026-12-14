"use server";

// "오늘 칸 채우기" 서버 함수 (slices.md S3 서버, decisions.md 결정 3, 5, 6)
// 서버 함수는 누구나 POST로 부를 수 있으므로 들어온 값을 모두 다시 확인한다.
// (node_modules/next/dist/docs/app/guides/data-security.md "Validating client input")
import { EMOTIONS, MAX_EMOTIONS, SITUATIONS } from "@/lib/choices";
import { createSupabase } from "@/lib/supabase";
import { dayKey, kstToday, type Cards } from "@/lib/feed";

export type FillTodayInput = {
  anonId: string;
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
  const sessionId = crypto.randomUUID();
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
