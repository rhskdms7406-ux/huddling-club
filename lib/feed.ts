// 내 피드: 브라우저(localStorage)에만 저장한다. (decisions.md 결정 2, 3, 12 / slices.md 공통 값)
// 이 파일은 브라우저에서만 불러 쓴다.

const ANON_ID_KEY = "huddling:anonId";
const FEED_KEY_PREFIX = "huddling:feed:"; // + "2026-12"

// 카드 3장의 내용 전체. 콘텐츠가 나중에 "사용 안 함"이 되어도 지난 칸이 깨지지 않게 통째로 저장한다. (결정 12)
export type Sutra = {
  id: string;
  sentence: string;
  plain: string;
  source: string;
  author: string;
  translator: string;
};
export type Video = {
  id: string;
  platform: "youtube_shorts" | "youtube_longform" | "instagram_reels";
  url: string;
  video_id: string;
  channel: string;
  title: string;
  speaker: string | null;
  start_sec: number | null;
  end_sec: number | null;
};
export type Idiom = {
  id: string;
  idiom: string;
  hanja: string;
  meaning: string;
};
export type Cards = { sutra: Sutra; video: Video; idiom: Idiom };

// 오늘 칸 하나
export type FeedEntry = {
  day: string; // "2026-12-12" (한국 날짜)
  emotions: string[];
  situation: string;
  sessionId: string;
  cards: Cards;
  videoReplacements?: number; // S6: 영상이 안 떠서 바꾼 횟수 (하루 2번까지)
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

export function dayKey({ year, month, day }: KstToday): string {
  return `${monthKey(year, month)}-${String(day).padStart(2, "0")}`;
}

// 오늘 칸을 이달 피드에 저장한다.
export function saveEntry(today: KstToday, entry: FeedEntry): void {
  const feed = readMonthFeed(today.year, today.month);
  feed[today.day] = entry;
  localStorage.setItem(FEED_KEY_PREFIX + monthKey(today.year, today.month), JSON.stringify(feed));
}

// 이달에 이미 받은 콘텐츠 ID. 서버가 고를 때 뺀다. (결정 6)
export function receivedIds(feed: MonthFeed) {
  const entries = Object.values(feed).filter((e) => e?.cards);
  return {
    sutras: entries.map((e) => e.cards.sutra.id),
    videos: entries.map((e) => e.cards.video.id),
    idioms: entries.map((e) => e.cards.idiom.id),
  };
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

// S6: 안 뜬 영상을 새 영상으로 바꿔 그 칸에 저장한다.
export function saveReplacedVideo(day: string, video: Video, replacements: number): void {
  const [year, month, d] = day.split("-").map(Number);
  const feed = readMonthFeed(year, month);
  const entry = feed[d];
  if (!entry) return;
  feed[d] = { ...entry, cards: { ...entry.cards, video }, videoReplacements: replacements };
  localStorage.setItem(FEED_KEY_PREFIX + monthKey(year, month), JSON.stringify(feed));
}

// S10: 이 브라우저에 저장된 지난 달 목록 (이달보다 앞선 달만, 최근 달부터)
export type SavedMonth = { year: number; month: number; filled: number };
export function listPastMonths(today: KstToday): SavedMonth[] {
  const months: SavedMonth[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const m = key && /^huddling:feed:(\d{4})-(\d{2})$/.exec(key);
    if (!m) continue;
    const year = Number(m[1]);
    const month = Number(m[2]);
    if (year * 12 + month >= today.year * 12 + today.month) continue;
    const filled = Object.values(readMonthFeed(year, month)).filter((e) => e?.cards).length;
    if (filled > 0) months.push({ year, month, filled });
  }
  return months.sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month));
}
