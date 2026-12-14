// 브라우저 쪽 행동 기록 (slices.md S8, decisions.md 결정 13)
// 세션 ID는 피드를 열 때(또는 처음 들어온 화면에서) 만들고, 탭이 살아 있는 동안 같은 값을 쓴다.
// 기록은 기다리지 않는다. 실패해도 화면 흐름은 그대로다.
import { logEvent, type ClientEvent } from "@/app/events-actions";
import { ensureAnonId } from "@/lib/feed";

const SESSION_KEY = "huddling:sessionId";

export function ensureSessionId(): string {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export function track(event: ClientEvent): void {
  logEvent(ensureAnonId(), ensureSessionId(), event).catch(() => {});
}
