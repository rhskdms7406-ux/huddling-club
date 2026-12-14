// 지난 달 목록 (slices.md S10, decisions.md 결정 12)
import Link from "next/link";
import { Suspense } from "react";
import MonthsList, { MonthsListFallback } from "./months-list";

export default function MonthsPage() {
  return (
    <main className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">지난 달</h1>
        <Link href="/" className="text-sm text-blue-700 underline">
          이달 피드
        </Link>
      </header>
      <Suspense fallback={<MonthsListFallback />}>
        <MonthsList />
      </Suspense>
    </main>
  );
}
