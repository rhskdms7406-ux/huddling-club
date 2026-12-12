// S1 확인용 임시 화면. 사용자(publishable 키) 권한으로 보이는 콘텐츠 수를 센다.
// S4에서 카드 화면을 만들면 지운다. (docs/slices.md S1)
import { connection } from "next/server";
import { createSupabase } from "@/lib/supabase";

const EMOTIONS = ["좌절", "분노", "체념", "무기력", "불안", "막막함", "자책", "외로움", "초조함"];
const PLATFORMS = [
  { key: "youtube_longform", label: "롱폼" },
  { key: "youtube_shorts", label: "숏츠" },
  { key: "instagram_reels", label: "릴스" },
];

// 공개 기준 (decisions.md 결정 7)
const TOTAL_NEEDED = { sutras: 31, videos: 0, idioms: 31 };
const PER_EMOTION_NEEDED = { sutras: 6, videos: 2, idioms: 4 };

type Row = { emotions: string[]; platform?: string };

function countByEmotion(rows: Row[]) {
  const counts = Object.fromEntries(EMOTIONS.map((e) => [e, 0])) as Record<string, number>;
  for (const row of rows) for (const e of row.emotions) counts[e] = (counts[e] ?? 0) + 1;
  return counts;
}

const mark = (ok: boolean) => (ok ? "✅" : "⚠️");

export default async function DevContentPage() {
  // 요청마다 DB를 새로 읽는다. (node_modules/next/dist/docs/app/api-reference/functions/connection.md)
  await connection();

  const supabase = createSupabase();
  const [sutras, videos, idioms, insert] = await Promise.all([
    supabase.from("sutras").select("emotions"),
    supabase.from("videos").select("emotions, platform"),
    supabase.from("idioms").select("emotions"),
    // 권한 확인: 사용자는 콘텐츠를 넣을 수 없어야 한다.
    supabase
      .from("idioms")
      .insert({ idiom: "권한확인", hanja: "-", meaning: "-", meaning_by: "-", emotions: ["불안"] }),
  ]);

  const error = sutras.error ?? videos.error ?? idioms.error;
  if (error) {
    return (
      <main>
        <h1 className="text-2xl font-bold">콘텐츠 확인 (S1)</h1>
        <p className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-red-800">
          불러오지 못했어요: {error.message}
        </p>
      </main>
    );
  }

  const kinds = [
    { key: "sutras", label: "경전", rows: sutras.data as Row[] },
    { key: "videos", label: "영상", rows: videos.data as Row[] },
    { key: "idioms", label: "사자성어", rows: idioms.data as Row[] },
  ] as const;
  const byKind = kinds.map((k) => ({ ...k, counts: countByEmotion(k.rows) }));
  const videoRows = videos.data as Row[];

  return (
    <main className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">콘텐츠 확인 (S1)</h1>
        <p className="mt-1 text-sm text-stone-600">
          사용자 권한(publishable 키)으로 보이는 콘텐츠 수예요. 사용 안 함(active = false)은 빠져요.
        </p>
      </header>

      <section>
        <h2 className="font-semibold">종류별 (공개 기준: 경전·사자성어 각 31개 이상)</h2>
        <ul className="mt-2 space-y-1">
          {byKind.map((k) => (
            <li key={k.key}>
              {k.label}:{" "}
              <strong data-testid={`count-${k.key}`}>{k.rows.length}</strong>개{" "}
              {mark(k.rows.length >= TOTAL_NEEDED[k.key])}
              {k.key === "videos" && (
                <span className="text-stone-600">
                  {" "}(
                  {PLATFORMS.map(
                    (p) => `${p.label} ${videoRows.filter((v) => v.platform === p.key).length}`,
                  ).join(" · ")}
                  )
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold">
          기분별 (공개 기준: 경전 {PER_EMOTION_NEEDED.sutras} · 영상 {PER_EMOTION_NEEDED.videos} · 사자성어{" "}
          {PER_EMOTION_NEEDED.idioms})
        </h2>
        <table className="mt-2 w-full border-collapse text-left">
          <thead>
            <tr className="bg-stone-100">
              <th className="border border-stone-300 px-3 py-1">기분</th>
              {byKind.map((k) => (
                <th key={k.key} className="border border-stone-300 px-3 py-1">
                  {k.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {EMOTIONS.map((e) => (
              <tr key={e}>
                <td className="border border-stone-300 px-3 py-1">{e}</td>
                {byKind.map((k) => {
                  const n = k.counts[e];
                  return (
                    <td
                      key={k.key}
                      data-testid={`emotion-${k.key}-${e}`}
                      className="border border-stone-300 px-3 py-1"
                    >
                      {n} {mark(n >= PER_EMOTION_NEEDED[k.key])}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="font-semibold">권한 확인</h2>
        <p className="mt-2">
          사용자가 사자성어 넣기:{" "}
          <strong data-testid="insert-blocked">{insert.error ? "막힘 ✅" : "들어감 ⚠️"}</strong>
        </p>
      </section>
    </main>
  );
}
