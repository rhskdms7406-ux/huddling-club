"use client";

// 지난 칸의 카드 3장 (slices.md S9)
// 상태: 카드 1~3 / 끝("피드 보기"만) / 없는 날짜(피드로 돌아가기)
// 운영자가 콘텐츠를 "사용 안 함"으로 바꿔도 브라우저에 통째로 저장된 내용을 보여 주므로 그대로 열린다. (결정 12)
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { track } from "@/lib/events";
import { readMonthFeed, type FeedEntry } from "@/lib/feed";
import CardViewer from "../../today/card-viewer";

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function findEntry(date: string): FeedEntry | null {
  const m = DATE.exec(date);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const entry = readMonthFeed(year, month)[day];
  return entry?.cards && entry.day === date ? entry : null;
}

export default function PastDay({ params }: { params: Promise<{ date: string }> }) {
  const { date } = use(params);
  use(browser("지난 칸은 이 브라우저에만 저장돼 있어요."));
  const [entry] = useState(() => findEntry(date));

  // S8 이벤트: 지난 칸 열기 (그 칸의 날짜). 개발 모드에서 두 번 돌아도 한 번만.
  const opened = useRef(false);
  useEffect(() => {
    if (!entry || opened.current) return;
    opened.current = true;
    track({ type: "past_open", payload: { day: entry.day } });
  }, [entry]);

  if (!entry) {
    return (
      <section data-testid="no-day" className="space-y-4 rounded-xl border border-stone-300 bg-white p-6">
        <p>이 날짜에 채운 칸이 없어요.</p>
        <Link href="/" className="text-blue-700 underline">
          피드로 돌아가기
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-500" data-testid="past-date">
        {date}
      </p>
      <CardViewer entry={entry} mode="past" />
    </div>
  );
}

export function PastDayFallback() {
  return <p className="text-stone-400">지난 칸을 불러오는 중…</p>;
}
