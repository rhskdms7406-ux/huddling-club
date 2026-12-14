"use client";

// 지난 달 목록: 이 브라우저에 저장된 달만 보여 준다. (slices.md S10)
// 상태: 지난 달 없음 / 목록 있음
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { track } from "@/lib/events";
import { kstToday, listPastMonths, monthKey } from "@/lib/feed";

export default function MonthsList() {
  use(browser("지난 달 피드는 이 브라우저에만 저장돼 있어요."));
  const [months] = useState(() => listPastMonths(kstToday()));

  // S8 이벤트: 지난 달 피드 열기 ("지난 달" 목록을 열었을 때). 개발 모드에서도 한 번만.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    track({ type: "past_month_open" });
  }, []);

  if (months.length === 0) {
    return (
      <p data-testid="no-months" className="rounded-xl border border-stone-300 bg-white p-6 text-stone-600">
        아직 지난 달 피드가 없어요. 달이 바뀌면 이달 피드가 여기에 남아요.
      </p>
    );
  }

  return (
    <ul data-testid="months" className="space-y-2">
      {months.map(({ year, month, filled }) => (
        <li key={monthKey(year, month)}>
          <Link
            href={`/months/${monthKey(year, month)}`}
            data-testid="month-link"
            className="block rounded-lg border border-stone-300 bg-white px-4 py-3"
          >
            {year}년 {month}월 · {filled}칸
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function MonthsListFallback() {
  return <p className="text-stone-400">지난 달을 불러오는 중…</p>;
}
