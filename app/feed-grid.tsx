"use client";

// 이달의 피드 격자 (slices.md S2)
// 오늘 날짜(한국 시간)와 내 피드(localStorage)는 브라우저에만 있으므로 브라우저에서만 그린다.
// (node_modules/next/dist/docs/app/guides/single-page-applications.md "Rendering components only in the browser")
import Link from "next/link";
import { use, useState } from "react";
import { browser } from "react-dom";
import { daysInMonth, ensureAnonId, kstToday, readMonthFeed } from "@/lib/feed";

const cell = "flex aspect-square items-center justify-center rounded-md border text-lg";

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
          const filled = Boolean(feed[day]);
          const label = (
            <>
              {day}
              {filled && <span className="ml-1 text-xs">· 채움</span>}
            </>
          );

          // 오늘 칸: 테두리로 표시, 누르면 /today
          if (day === today.day) {
            return (
              <li key={day}>
                <Link
                  href="/today"
                  data-testid="cell-today"
                  data-day={day}
                  aria-label={`오늘 ${today.month}월 ${day}일 칸 채우기`}
                  className={`${cell} border-4 border-stone-900 bg-white font-bold`}
                >
                  {label}
                </Link>
              </li>
            );
          }

          // 지난 날·앞으로 올 날: 흐리게, 안 눌림. 채운 지난 칸 다시 보기는 S9에서 만든다.
          const state = filled ? "filled" : day < today.day ? "past" : "future";
          return (
            <li key={day}>
              <div
                data-testid={`cell-${state}`}
                data-day={day}
                className={`${cell} ${
                  filled ? "border-stone-400 bg-stone-200" : "border-stone-200 bg-stone-100 text-stone-400"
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
