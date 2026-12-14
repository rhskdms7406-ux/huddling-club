"use client";

// 지난 달 피드 격자 (slices.md S10)
// S2와 같은 3열 격자. 모든 칸이 지난 칸이라 채울 수 없고, 채운 칸은 S9처럼 /day/[날짜]에서 다시 본다.
import Link from "next/link";
import { use, useState } from "react";
import { browser } from "react-dom";
import { emotionColor } from "@/lib/choices";
import { daysInMonth, kstToday, readMonthFeed, type MonthFeed as Feed } from "@/lib/feed";
import { cell, FilledPost } from "../../feed-grid";

type Loaded = { year: number; month: number; feed: Feed } | null;

// 주소가 "2026-11"처럼 맞고, 이달보다 앞선 달이고, 채운 칸이 있을 때만 보여 준다.
function load(ym: string): Loaded {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const today = kstToday();
  if (month < 1 || month > 12 || year * 12 + month >= today.year * 12 + today.month) return null;
  const feed = readMonthFeed(year, month);
  return Object.values(feed).some((e) => e?.cards) ? { year, month, feed } : null;
}

export default function MonthFeed({ params }: { params: Promise<{ ym: string }> }) {
  const { ym } = use(params);
  use(browser("지난 달 피드는 이 브라우저에만 저장돼 있어요."));
  const [loaded] = useState(() => load(ym));

  if (!loaded) {
    return (
      <section data-testid="no-month" className="space-y-4 rounded-xl border border-stone-300 bg-white p-6">
        <p>이 달의 피드가 없어요.</p>
        <Link href="/months" className="text-blue-700 underline">
          지난 달 목록으로
        </Link>
      </section>
    );
  }

  const { year, month, feed } = loaded;
  const total = daysInMonth(year, month);
  const filledCount = Object.values(feed).filter((e) => e?.cards).length;

  return (
    <section>
      <h2 className="text-lg font-semibold">
        {year}년 {month}월
        <span className="ml-2 text-sm font-normal text-stone-600" data-testid="filled-count">
          채운 칸 {filledCount}개
        </span>
      </h2>
      <ol className="mt-3 grid grid-cols-3 gap-2" data-testid="month-grid">
        {Array.from({ length: total }, (_, i) => i + 1).map((day) => {
          const entry = feed[day];
          if (entry?.cards) {
            const color = emotionColor(entry.emotions[0]);
            return (
              <li key={day}>
                <Link
                  href={`/day/${entry.day}`}
                  data-testid="cell-filled"
                  data-day={day}
                  data-color={color}
                  aria-label={`${month}월 ${day}일 칸 다시 보기`}
                  className={`${cell} overflow-hidden border-stone-300 ${color}`}
                >
                  <FilledPost day={day} entry={entry} />
                </Link>
              </li>
            );
          }
          return (
            <li key={day}>
              <div
                data-testid="cell-past"
                data-day={day}
                className={`${cell} border-stone-200 bg-stone-100 text-stone-400`}
              >
                {day}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function MonthFeedFallback() {
  return <p className="text-stone-400">지난 달 피드를 불러오는 중…</p>;
}
