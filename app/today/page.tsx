// 오늘 칸 채우기 (slices.md S3)
import Link from "next/link";
import { Suspense } from "react";
import FillToday, { FillTodayFallback } from "./fill-today";

export default function TodayPage() {
  return (
    <main className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">오늘 칸</h1>
        <Link href="/" className="text-sm text-blue-700 underline">
          피드
        </Link>
      </header>
      <Suspense fallback={<FillTodayFallback />}>
        <FillToday />
      </Suspense>
    </main>
  );
}
