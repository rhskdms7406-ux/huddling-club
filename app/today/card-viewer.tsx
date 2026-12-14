"use client";

// 카드 3장을 한 장씩 넘겨 보기 (slices.md S4, decisions.md 결정 9, 10, 11)
// 순서는 항상 경전 → 영상 → 사자성어(PRD 지킬 것 2). 앞으로만 간다.
// 서버·DB 없이, S3에서 브라우저에 저장한 카드 내용만 보여 준다.
// S5: 휴대폰은 카드를 위나 왼쪽으로 밀어 넘긴다. 아래·오른쪽은 아무 일도 없다.
import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { FeedEntry, Idiom, Sutra, Video } from "@/lib/feed";

const LAST = 2;
// 이만큼(px) 밀어야 다음 카드로 넘어간다. 덜 밀면 제자리로 돌아온다.
const SWIPE_DISTANCE = 60;

type Phase = "idle" | "dragging" | "returning";
type Offset = { x: number; y: number };

// 앞으로 가는 쪽(위·왼쪽)으로 민 만큼만 카드를 움직인다. 뒤로 가는 쪽은 0.
function forwardOffset(dx: number, dy: number): Offset {
  if (Math.abs(dy) > Math.abs(dx)) return { x: 0, y: Math.min(dy, 0) };
  return { x: Math.min(dx, 0), y: 0 };
}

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

  // 밀기 (S5): 밀기 시작 → 충분히 밀면 다음 카드 / 덜 밀면 제자리로
  const [phase, setPhase] = useState<Phase>("idle");
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  // 밀고 난 직후의 클릭(영상 소리 켜기 등)은 무시한다.
  const swiped = useRef(false);

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    if (!e.isPrimary) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    swiped.current = false;
    setPhase("dragging");
    setOffset({ x: 0, y: 0 });
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    // 실제로 밀기 시작했을 때만 손가락을 붙잡는다. 톡 누르기(영상 소리)는 그대로 둔다.
    if (!swiped.current && Math.hypot(dx, dy) > 8) {
      swiped.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // 이미 끝난 손가락이면 붙잡지 못해도 밀기는 그대로 동작한다.
      }
    }
    setOffset(forwardOffset(dx, dy));
  }

  function onPointerEnd(e: PointerEvent<HTMLElement>) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    start.current = null;
    const o = forwardOffset(e.clientX - s.x, e.clientY - s.y);
    const distance = Math.max(-o.x, -o.y);
    if (e.type === "pointerup" && distance >= SWIPE_DISTANCE && step < LAST) {
      next();
      setOffset({ x: 0, y: 0 });
      setPhase("idle");
    } else {
      setOffset({ x: 0, y: 0 });
      setPhase(distance > 0 ? "returning" : "idle");
    }
  }

  const { sutra, video, idiom } = entry.cards;

  return (
    <section className="space-y-4" data-testid="card-viewer" data-step={step + 1}>
      <p className="text-sm text-stone-600">
        {step + 1} / 3 · {entry.emotions.join(" · ")} / {entry.situation}
        <span className="ml-2 text-xs text-stone-400">휴대폰은 위·왼쪽으로 밀어 넘겨요</span>
      </p>

      <article
        data-testid="card"
        data-swipe={phase}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onTransitionEnd={() => setPhase((p) => (p === "returning" ? "idle" : p))}
        style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
        className={`min-h-80 touch-none select-none rounded-xl border border-stone-300 bg-white p-5 ${
          phase === "dragging" ? "" : "transition-transform duration-200"
        }`}
      >
        {step === 0 && <SutraCard sutra={sutra} />}
        {step === 1 && <VideoCard video={video} swiped={swiped} />}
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
// S5: 영상 위를 투명한 막으로 덮어서, 영상 위에서 밀어도 카드가 넘어간다.
// 유튜브는 막을 톡 누르면 소리를 켜고 끈다. "영상 조작하기"를 누르면 막이 치워져 영상 버튼을 쓸 수 있다.
function VideoCard({ video, swiped }: { video: Video; swiped: React.RefObject<boolean> }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [controlling, setControlling] = useState(false);
  const [muted, setMuted] = useState(true);
  const isReel = video.platform === "instagram_reels";

  function toggleSound() {
    if (swiped.current || isReel) return;
    const func = muted ? "unMute" : "mute";
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
    setMuted(!muted);
  }

  return (
    <div data-testid="card-video" className="space-y-3">
      <p className="text-xs text-stone-500">2. 명언·명대사 영상</p>
      <div className="relative mx-auto w-full">
        {isReel ? (
          // 인스타그램 공식 임베드. 재생 방식은 인스타그램이 정한다.
          <iframe
            ref={frame}
            data-testid="video-embed"
            src={`https://www.instagram.com/reel/${video.video_id}/embed/`}
            title={video.title}
            className="mx-auto block h-[560px] w-full max-w-sm rounded border-0"
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <iframe
            ref={frame}
            data-testid="video-embed"
            src={youtubeSrc(video)}
            title={video.title}
            className={`mx-auto block w-full rounded border-0 ${
              video.platform === "youtube_shorts" ? "aspect-9/16 max-w-xs" : "aspect-video"
            }`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )}
        {!controlling && (
          <div
            data-testid="video-overlay"
            onClick={toggleSound}
            className="absolute inset-0 flex items-end justify-center pb-2"
          >
            {!isReel && (
              <span className="rounded bg-black/60 px-2 py-1 text-xs text-white">
                {muted ? "톡 누르면 소리 켜기" : "톡 누르면 소리 끄기"}
              </span>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        data-testid="video-control"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => setControlling((c) => !c)}
        className="rounded border border-stone-300 px-3 py-1 text-sm"
      >
        {controlling ? "다시 밀어서 넘기기" : isReel ? "영상 조작하기 (릴스 재생)" : "영상 조작하기"}
      </button>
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
  // 소리 켜기·끄기를 페이지에서 보내려면 유튜브 IFrame API를 켠다. (S5)
  params.set("enablejsapi", "1");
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
