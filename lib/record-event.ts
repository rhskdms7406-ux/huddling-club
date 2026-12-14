// 이벤트 한 줄을 events 표에 넣는다. 서버에서만 쓴다. (slices.md S8, decisions.md 결정 13)
// 기록이 실패해도 사용자 흐름은 막지 않는다.
import { createSupabase } from "@/lib/supabase";

export type EventType =
  | "feed_open"
  | "fill_today"
  | "card_view"
  | "done"
  | "feel_better"
  | "past_open"
  | "past_month_open"
  | "video_error";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function recordEvent(
  anonId: string,
  sessionId: string,
  type: EventType,
  payload: Record<string, unknown> = {},
): Promise<boolean> {
  const { error } = await createSupabase()
    .from("events")
    .insert({ anon_id: anonId, session_id: sessionId, type, payload });
  return !error;
}
