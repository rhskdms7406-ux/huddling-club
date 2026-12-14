"use client";

// 카드 3장을 한 장씩 넘겨 보기 (slices.md S4, decisions.md 결정 9, 10, 11)
// 순서는 항상 경전 → 영상 → 사자성어(PRD 지킬 것 2). 앞으로만 간다.
// 서버·DB 없이, S3에서 브라우저에 저장한 카드 내용만 보여 준다.
import Link from "next/link";
import { useEffect, useState } from "react";
import type { FeedEntry, Idiom, Sutra, Video } from "@/lib/feed";

const LAST = 2;

export default function CardViewer({ entry }: { entry: FeedEntry }) {
  // 오늘 칸을 다시 열면 항상 카드 1부터 (결정 11)
  const [step, setStep] = useState(0);
  const next = () => setStep((s) => Math.min(s + 1, LAST));

  // PC: 키보드 아래 화살표로도 넘긴다. (결정 10)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      setStep((s) => Math.min(s + 1, LAST));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { sutra, video, idiom } = entry.cards;

  return (
    <section className="space-y-4" data-testid="card-viewer" data-step={step + 1}>
      <p className="text-sm text-stone-600">
        {step + 1} / 3 · {entry.emotions.join(" · ")} / {entry.situation}
      </p>

      <article className="min-h-80 rounded-xl border border-stone-300 bg-white p-5">
        {step === 0 && <SutraCard sutra={sutra} />}
        {step === 1 && <VideoCard video={video} />}
        {step === 2 && <IdiomCard idiom={idiom} />}
      </article>

      {/* "잘했어요" 화면은 S7에서 만든다. 뒤로 가는 버튼은 두지 않는다. */}
      {step < LAST ? (
        <button
          type="button"
          data-testid="next"
          onClick={next}
          className="w-full rounded-lg bg-stone-900 py-3 font-semibold text-white"
        >
          다음 <span className="text-sm font-normal opacity-70">(↓)</span>
        </button>
      ) : (
        <Link href="/" className="inline-block text-blue-700 underline">
          피드로 돌아가기
        </Link>
      )}
    </section>
  );
}

function SutraCard({ sutra }: { sutra: Sutra }) {
  return (
    <div data-testid="card-sutra" className="space-y-4">
      <p className="text-xs text-stone-500">1. 불교 경전 한 문장</p>
      <p className="text-lg leading-relaxed">{sutra.sentence}</p>
      <p className="rounded bg-stone-100 p-3 text-stone-700">{sutra.plain}</p>
      <p className="text-sm text-stone-500" data-testid="sutra-source">
        {sutra.source} · 옮긴 사람: {sutra.translator}
      </p>
    </div>
  );
}

// 영상은 공식 임베드로만 띄운다. 내려받지 않는다. (결정 9, PRD 안 만들 것 5)
function VideoCard({ video }: { video: Video }) {
  return (
    <div data-testid="card-video" className="space-y-3">
      <p className="text-xs text-stone-500">2. 명언·명대사 영상</p>
      {video.platform === "instagram_reels" ? (
        // 인스타그램 공식 임베드. 재생 방식은 인스타그램이 정한다.
        <iframe
          data-testid="video-embed"
          src={`https://www.instagram.com/reel/${video.video_id}/embed/`}
          title={video.title}
          className="mx-auto h-[620px] w-full max-w-sm rounded border-0"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <iframe
          data-testid="video-embed"
          src={youtubeSrc(video)}
          title={video.title}
          className={`mx-auto w-full rounded border-0 ${
            video.platform === "youtube_shorts" ? "aspect-9/16 max-w-xs" : "aspect-video"
          }`}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      )}
      <p className="font-medium">{video.title}</p>
      <p className="text-sm text-stone-500" data-testid="video-channel">
        {video.channel}
        {video.speaker && ` · ${video.speaker}`}
      </p>
    </div>
  );
}

// 소리 없이 자동 재생, 자막 켜기. 롱폼은 명언 구간이 있으면 그 구간만. (결정 9)
function youtubeSrc(video: Video): string {
  const params = new URLSearchParams({ autoplay: "1", mute: "1", playsinline: "1", cc_load_policy: "1" });
  if (video.platform === "youtube_longform") {
    if (video.start_sec != null) params.set("start", String(video.start_sec));
    if (video.end_sec != null) params.set("end", String(video.end_sec));
  }
  return `https://www.youtube.com/embed/${video.video_id}?${params}`;
}

function IdiomCard({ idiom }: { idiom: Idiom }) {
  return (
    <div data-testid="card-idiom" className="space-y-4 text-center">
      <p className="text-left text-xs text-stone-500">3. 사자성어</p>
      <p className="text-3xl font-bold">{idiom.idiom}</p>
      <p className="text-xl text-stone-600">{idiom.hanja}</p>
      <p className="leading-relaxed">{idiom.meaning}</p>
    </div>
  );
}
