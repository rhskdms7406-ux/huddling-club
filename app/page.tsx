// 이달의 피드 (slices.md S2, decisions.md 결정 10, 12)
import Link from "next/link";
import { Suspense } from "react";
import FeedGrid, { FeedGridFallback } from "./feed-grid";

export default function Home() {
  return (
    <main className="space-y-4">
      <header>
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">Huddling</h1>
          {/* S10: 지난 달 피드 목록 */}
          <Link href="/months" data-testid="past-months-link" className="text-sm text-blue-700 underline">
            지난 달
          </Link>
        </div>
        <p className="mt-1 text-sm text-stone-600">불안한 날, 오늘 칸을 눌러 카드 3장을 받아요.</p>
      </header>

      <Suspense fallback={<FeedGridFallback />}>
        <FeedGrid />
      </Suspense>

      <p className="text-sm text-stone-600" data-testid="storage-notice">
        기기를 바꾸거나 브라우저 기록을 지우면 피드가 사라져요.
      </p>
    </main>
  );
}
