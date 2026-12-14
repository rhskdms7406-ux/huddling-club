"use client";

// 오늘 칸 채우기: 기분·상황 고르기 (slices.md S3 화면, decisions.md 결정 4, 5, 11)
// 익명 ID와 이달 피드는 브라우저에만 있으므로 브라우저에서만 그린다. (S2와 같은 방식)
import Link from "next/link";
import { use, useState, useTransition } from "react";
import { browser } from "react-dom";
import { EMOTIONS, MAX_EMOTIONS, SITUATIONS } from "@/lib/choices";
import { ensureAnonId, kstToday, readMonthFeed, receivedIds, saveEntry, type FeedEntry } from "@/lib/feed";
import { fillToday } from "./actions";

const chip = "rounded-full border px-3 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-40";
const chipOn = "border-stone-900 bg-stone-900 text-white";
const chipOff = "border-stone-300 bg-white";

export default function FillToday() {
  use(browser("익명 ID와 내 피드는 브라우저에만 있어요."));

  const [today] = useState(() => kstToday());
  const [anonId] = useState(() => ensureAnonId());
  // 오늘 이미 채웠으면 입력 화면 없이 오늘 카드로 바로 간다. (결정 11)
  const [entry, setEntry] = useState<FeedEntry | null>(
    () => readMonthFeed(today.year, today.month)[today.day] ?? null,
  );

  const [emotions, setEmotions] = useState<string[]>([]);
  const [situation, setSituation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (entry) return <TodayCards entry={entry} />;

  const canSubmit = emotions.length >= 1 && situation !== null && !pending;
  const full = emotions.length >= MAX_EMOTIONS;

  function toggleEmotion(e: string) {
    setEmotions((cur) => (cur.includes(e) ? cur.filter((x) => x !== e) : [...cur, e]));
  }

  function submit() {
    if (!canSubmit || !situation) return;
    setError(null);
    startTransition(async () => {
      try {
        const feed = readMonthFeed(today.year, today.month);
        const result = await fillToday({ anonId, emotions, situation, exclude: receivedIds(feed) });
        if (!result.ok) {
          setError(result.message);
          return;
        }
        const saved: FeedEntry = {
          day: result.day,
          emotions,
          situation,
          sessionId: result.sessionId,
          cards: result.cards,
        };
        saveEntry(today, saved);
        setEntry(saved);
      } catch {
        setError("연결이 끊겼어요. 다시 시도해 주세요.");
      }
    });
  }

  return (
    <div className="space-y-6" data-testid="fill-form">
      <section>
        <h2 className="font-semibold">
          지금 기분은? <span className="text-sm font-normal text-stone-600">1~3개</span>
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {EMOTIONS.map((e) => {
            const on = emotions.includes(e);
            return (
              <button
                key={e}
                type="button"
                data-testid="emotion-chip"
                aria-pressed={on}
                disabled={pending || (full && !on)}
                onClick={() => toggleEmotion(e)}
                className={`${chip} ${on ? chipOn : chipOff}`}
              >
                {e}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="font-semibold">
          어떤 상황인가요? <span className="text-sm font-normal text-stone-600">1개</span>
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {SITUATIONS.map((s) => {
            const on = situation === s;
            return (
              <button
                key={s}
                type="button"
                data-testid="situation-chip"
                aria-pressed={on}
                disabled={pending}
                onClick={() => setSituation(on ? null : s)}
                className={`${chip} ${on ? chipOn : chipOff}`}
              >
                {s}
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-sm text-stone-600" data-testid="save-notice">
        고른 기분과 상황은 서비스 개선을 위해 저장돼요.
      </p>

      <button
        type="button"
        data-testid="submit"
        disabled={!canSubmit}
        onClick={submit}
        className="w-full rounded-lg bg-stone-900 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {pending ? "카드를 고르는 중…" : "오늘 칸 채우기"}
      </button>

      {error && (
        <p role="alert" data-testid="error" className="rounded border border-red-300 bg-red-50 p-3 text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

// 오늘 받은 카드. S4 전에는 콘텐츠 3개의 제목만 보여 준다. (slices.md S3)
function TodayCards({ entry }: { entry: FeedEntry }) {
  const { sutra, video, idiom } = entry.cards;
  return (
    <section className="space-y-3" data-testid="today-cards">
      <h2 className="font-semibold">오늘 받은 카드 3장</h2>
      <p className="text-sm text-stone-600">
        {entry.emotions.join(" · ")} / {entry.situation}
      </p>
      <ol className="space-y-2">
        <li className="rounded border border-stone-300 bg-white p-3" data-testid="card-sutra">
          <span className="text-xs text-stone-500">1. 경전</span>
          <p>{sutra.source}</p>
        </li>
        <li className="rounded border border-stone-300 bg-white p-3" data-testid="card-video">
          <span className="text-xs text-stone-500">2. 영상</span>
          <p>{video.title}</p>
        </li>
        <li className="rounded border border-stone-300 bg-white p-3" data-testid="card-idiom">
          <span className="text-xs text-stone-500">3. 사자성어</span>
          <p>
            {idiom.idiom} ({idiom.hanja})
          </p>
        </li>
      </ol>
      <Link href="/" className="inline-block text-blue-700 underline">
        피드로 돌아가기
      </Link>
    </section>
  );
}

export function FillTodayFallback() {
  return <p className="text-stone-400">오늘 칸을 불러오는 중…</p>;
}
