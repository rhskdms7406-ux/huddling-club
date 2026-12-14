"use server";

// 화면에서 일어난 행동을 기록하는 서버 함수 (slices.md S8, decisions.md 결정 13)
// 누구나 POST로 부를 수 있으므로 종류와 값을 모두 다시 확인한다.
// (node_modules/next/dist/docs/app/getting-started/mutating-data.md)
// fill_today와 video_error는 서버가 직접 남기므로 여기서는 받지 않는다.
import { recordEvent, UUID } from "@/lib/record-event";

export type ClientEvent =
  | { type: "feed_open"; payload: { filled: number } }
  | { type: "card_view"; payload: { order: 1 | 2 | 3; kind: "sutra" | "video" | "idiom"; content_id: string } }
  | { type: "past_open"; payload: { day: string } }
  | { type: "past_month_open"; payload?: Record<string, never> }
  | { type: "done"; payload?: Record<string, never> }
  | { type: "feel_better"; payload?: Record<string, never> };

const KIND_BY_ORDER = { 1: "sutra", 2: "video", 3: "idiom" } as const;

export async function logEvent(anonId: string, sessionId: string, event: ClientEvent): Promise<boolean> {
  if (typeof anonId !== "string" || !UUID.test(anonId)) return false;
  if (typeof sessionId !== "string" || !UUID.test(sessionId)) return false;

  switch (event?.type) {
    case "feed_open": {
      const filled = event.payload?.filled;
      if (!Number.isInteger(filled) || filled < 0 || filled > 31) return false;
      return recordEvent(anonId, sessionId, "feed_open", { filled });
    }
    case "card_view": {
      const { order, kind, content_id } = event.payload ?? {};
      if (!(order === 1 || order === 2 || order === 3) || KIND_BY_ORDER[order] !== kind) return false;
      if (typeof content_id !== "string" || !UUID.test(content_id)) return false;
      return recordEvent(anonId, sessionId, "card_view", { order, kind, content_id });
    }
    case "past_open": {
      // S9: 지난 칸 열기. 그 칸의 날짜 "2026-12-14"
      const day = event.payload?.day;
      if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
      return recordEvent(anonId, sessionId, "past_open", { day });
    }
    case "done":
    case "feel_better":
    case "past_month_open":
      return recordEvent(anonId, sessionId, event.type);
    default:
      return false;
  }
}
