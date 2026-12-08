// S1 확인용 임시 화면. 사용자(publishable 키) 권한으로 보이는 카드 수를 센다.
// S3에서 카드 화면을 만들면 지운다. (docs/slices.md S1)
import { createSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const EMOTIONS = ["좌절", "분노", "체념", "무기력", "불안", "자책", "외로움", "초조함"];
// 공개 전 감정마다 필요한 수 (decisions.md 결정 6)
const NEEDED = { videos: 2, worries: 3, quotes: 6 };

type Row = { emotions: string[] };

function countByEmotion(rows: Row[]) {
  const counts = Object.fromEntries(EMOTIONS.map((e) => [e, 0])) as Record<string, number>;
  for (const row of rows) for (const e of row.emotions) counts[e] = (counts[e] ?? 0) + 1;
  return counts;
}

export default async function DevCardsPage() {
  const supabase = createSupabase();
  const [videos, worries, quotes, rawWorries] = await Promise.all([
    supabase.from("videos").select("emotions"),
    supabase.from("public_worries").select("emotions"),
    supabase.from("quotes").select("emotions"),
    // 권한 확인: 사용자는 worries 테이블을 직접 읽을 수 없어야 한다.
    supabase.from("worries").select("id"),
  ]);

  const error = videos.error ?? worries.error ?? quotes.error;
  if (error) {
    return (
      <main>
        <h1>카드 확인 (S1)</h1>
        <p>불러오지 못했어요: {error.message}</p>
      </main>
    );
  }

  const kinds = [
    { key: "videos", label: "유튜브 영상", rows: videos.data as Row[] },
    { key: "worries", label: "고민 (승인됨)", rows: worries.data as Row[] },
    { key: "quotes", label: "책 구절", rows: quotes.data as Row[] },
  ] as const;
  const byKind = kinds.map((k) => ({ ...k, counts: countByEmotion(k.rows) }));

  return (
    <main>
      <h1>카드 확인 (S1)</h1>
      <p>사용자 권한(publishable 키)으로 보이는 카드 수예요.</p>

      <h2>종류별</h2>
      <ul>
        {byKind.map((k) => (
          <li key={k.key}>
            {k.label}: <strong data-testid={`count-${k.key}`}>{k.rows.length}</strong>개
          </li>
        ))}
      </ul>

      <h2>감정별 (공개 기준: 영상 {NEEDED.videos} · 고민 {NEEDED.worries} · 구절 {NEEDED.quotes})</h2>
      <table>
        <thead>
          <tr>
            <th>감정</th>
            {byKind.map((k) => (
              <th key={k.key}>{k.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {EMOTIONS.map((e) => (
            <tr key={e}>
              <td>{e}</td>
              {byKind.map((k) => {
                const n = k.counts[e];
                const ok = n >= NEEDED[k.key];
                return (
                  <td key={k.key}>
                    {n} {ok ? "✅" : "⚠️"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h2>권한 확인</h2>
      <p>
        worries 테이블 직접 읽기:{" "}
        <strong data-testid="raw-worries">
          {rawWorries.error ? "막힘 ✅" : `${rawWorries.data?.length ?? 0}개 보임 ${rawWorries.data?.length ? "⚠️" : "✅"}`}
        </strong>
      </p>
    </main>
  );
}
