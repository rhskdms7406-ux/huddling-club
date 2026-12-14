// 내 피드: 브라우저(localStorage)에만 저장한다. (decisions.md 결정 2, 3, 12 / slices.md 공통 값)
// 이 파일은 브라우저에서만 불러 쓴다.

const ANON_ID_KEY = "huddling:anonId";
const FEED_KEY_PREFIX = "huddling:feed:"; // + "2026-12"

// 오늘 칸 하나. 카드 내용은 S3에서 채운다.
export type FeedEntry = {
  day: string; // "2026-12-12" (한국 날짜)
  emotions: string[];
  situation: string;
  cards?: unknown;
};

// 한 달 피드: 날짜(1~31) → 칸
export type MonthFeed = Record<number, FeedEntry>;

export type KstToday = { year: number; month: number; day: number };

// "오늘"은 한국 시간 자정에 바뀐다. 휴대폰 시간대와 상관없이 Asia/Seoul로 계산한다. (결정 3)
export function kstToday(now: Date = new Date()): KstToday {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

// 처음 들어오면 무작위 익명 ID를 만든다. 이름·이메일·기기 정보는 모으지 않는다. (결정 2)
export function ensureAnonId(): string {
  const saved = localStorage.getItem(ANON_ID_KEY);
  if (saved) return saved;
  const id = crypto.randomUUID();
  localStorage.setItem(ANON_ID_KEY, id);
  return id;
}

export function readMonthFeed(year: number, month: number): MonthFeed {
  const raw = localStorage.getItem(FEED_KEY_PREFIX + monthKey(year, month));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as MonthFeed) : {};
  } catch {
    return {};
  }
}
