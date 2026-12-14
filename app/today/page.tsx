// 오늘 칸 채우기. 기분·상황 고르기는 S3에서 만든다. (slices.md S2: S3 전에는 빈 화면)
import Link from "next/link";

export default function TodayPage() {
  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-bold">오늘 칸</h1>
      <p className="text-stone-600">준비 중이에요.</p>
      <Link href="/" className="text-blue-700 underline">
        피드로 돌아가기
      </Link>
    </main>
  );
}
