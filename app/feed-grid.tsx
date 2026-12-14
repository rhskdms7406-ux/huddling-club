"use client";

// 이달의 피드 격자 (slices.md S2)
// 오늘 날짜(한국 시간)와 내 피드(localStorage)는 브라우저에만 있으므로 브라우저에서만 그린다.
// (node_modules/next/dist/docs/app/guides/single-page-applications.md "Rendering components only in the browser")
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { emotionColor } from "@/lib/choices";
import { ensureSessionId, track } from "@/lib/events";
import { daysInMonth, ensureAnonId, kstToday, readMonthFeed, type FeedEntry } from "@/lib/feed";

export const cell = "flex aspect-square items-center justify-center rounded-md border text-lg";

// 채운 칸은 그날 받은 말로 만든 게시물이다. (slices.md S7, 결정 10)
// 경전 한 문장을 가운데에, 사자성어를 아래에 작게. 바탕은 첫 번째 기분의 색. 길면 말줄임(…).
export function FilledPost({ day, entry }: { day: number; entry: FeedEntry }) {
  return (
    <span className="flex h-full w-full flex-col justify-between p-1.5 text-left">
      <span className="text-[10px] font-normal text-stone-600">{day}</span>
      <span data-testid="cell-sentence" className="line-clamp-4 text-[11px] leading-snug font-normal sm:text-sm">
        {entry.cards.sutra.sentence}
      </span>
      <span data-testid="cell-idiom" className="text-center text-[10px] font-semibold text-stone-700">
        {entry.cards.idiom.idiom}
      </span>
    </span>
  );
}

export default function FeedGrid() {
  use(browser("오늘 날짜와 내 피드는 브라우저에만 있어요."));

  // 처음 그릴 때 한 번만 읽는다. 익명 ID도 이때 만든다.
  const [{ today, feed }] = useState(() => {
    ensureAnonId();
    const today = kstToday();
    return { today, feed: readMonthFeed(today.year, today.month) };
  });

  const total = daysInMonth(today.year, today.month);
  const filledCount = Object.keys(feed).length;

  // S8: 피드가 화면에 나오면 feed_open을 남긴다. 세션 ID는 여기서 처음 만든다.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    ensureSessionId();
    track({ type: "feed_open", payload: { filled: filledCount } });
  }, [filledCount]);

  return (
    <section>
      <h2 className="text-lg font-semibold">
        {today.year}년 {today.month}월
        <span className="ml-2 text-sm font-normal text-stone-600" data-testid="filled-count">
          이달에 채운 칸 {filledCount}개
        </span>
      </h2>

      <ol className="mt-3 grid grid-cols-3 gap-2" data-testid="feed-grid">
        {Array.from({ length: total }, (_, i) => i + 1).map((day) => {
          const entry = feed[day];
          const filled = Boolean(entry?.cards);
          const color = filled ? emotionColor(entry.emotions[0]) : "";
          const label = filled ? <FilledPost day={day} entry={entry} /> : day;

          // 오늘 칸: 테두리로 표시, 누르면 /today
          if (day === today.day) {
            return (
              <li key={day}>
                <Link
                  href="/today"
                  data-testid="cell-today"
                  data-day={day}
                  data-filled={filled}
                  data-color={color || undefined}
                  aria-label={
                    filled ? `오늘 ${today.month}월 ${day}일 칸 다시 보기` : `오늘 ${today.month}월 ${day}일 칸 채우기`
                  }
                  className={`${cell} overflow-hidden border-4 border-stone-900 font-bold ${filled ? color : "bg-white"}`}
                >
                  {label}
                </Link>
              </li>
            );
          }

          // 채운 지난 칸: 누르면 /day/[날짜]에서 그날 카드 3장을 처음부터 (S9)
          if (filled && day < today.day) {
            return (
              <li key={day}>
                <Link
                  href={`/day/${entry.day}`}
                  data-testid="cell-filled"
                  data-day={day}
                  data-color={color}
                  aria-label={`${today.month}월 ${day}일 칸 다시 보기`}
                  className={`${cell} overflow-hidden border-stone-300 ${color}`}
                >
                  {label}
                </Link>
              </li>
            );
          }

          // 지난 빈칸·앞으로 올 날: 흐리게, 안 눌림.
          const state = filled ? "filled" : day < today.day ? "past" : "future";
          return (
            <li key={day}>
              <div
                data-testid={`cell-${state}`}
                data-day={day}
                data-color={color || undefined}
                className={`${cell} overflow-hidden ${
                  filled ? `border-stone-300 ${color}` : "border-stone-200 bg-stone-100 text-stone-400"
                }`}
              >
                {label}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// 브라우저에서 그리기 전까지 보여 줄 자리
export function FeedGridFallback() {
  return (
    <section aria-busy="true">
      <h2 className="text-lg font-semibold text-stone-400">이달의 피드를 불러오는 중…</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {Array.from({ length: 30 }, (_, i) => (
          <div key={i} className={`${cell} border-stone-100 bg-stone-100`} />
        ))}
      </div>
    </section>
  );
}
