// 지난 달 피드 (slices.md S10)
// 연-월은 주소에서, 칸 내용은 브라우저(localStorage)에서 읽는다. 서버·DB는 쓰지 않는다.
// params는 Promise라서 브라우저 쪽 컴포넌트가 Suspense 안에서 use()로 꺼낸다.
// (node_modules/next/dist/docs/app/api-reference/file-conventions/dynamic-routes.md)
import Link from "next/link";
import { Suspense } from "react";
import MonthFeed, { MonthFeedFallback } from "./month-feed";

export default function MonthPage({ params }: PageProps<"/months/[ym]">) {
  return (
    <main className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">지난 달 피드</h1>
        <Link href="/months" className="text-sm text-blue-700 underline">
          지난 달 목록
        </Link>
      </header>
      <Suspense fallback={<MonthFeedFallback />}>
        <MonthFeed params={params} />
      </Suspense>
    </main>
  );
}
