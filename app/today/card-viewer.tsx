"use client";

// 카드 3장을 한 장씩 넘겨 보기 (slices.md S4, decisions.md 결정 9, 10, 11)
// 순서는 항상 경전 → 영상 → 사자성어(PRD 지킬 것 2). 앞으로만 간다.
// 서버·DB 없이, S3에서 브라우저에 저장한 카드 내용만 보여 준다.
// S5: 휴대폰은 카드를 위나 왼쪽으로 밀어 넘긴다. 아래·오른쪽은 아무 일도 없다.
// S6: 유튜브 영상이 오류를 알리면 서버에 다른 영상을 요청한다. 하루 2번까지.
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import {
  ensureAnonId,
  readMonthFeed,
  receivedIds,
  saveReplacedVideo,
  type FeedEntry,
  type Idiom,
  type Sutra,
  type Video,
} from "@/lib/feed";
import { ensureSessionId, track } from "@/lib/events";
import { replaceVideo } from "./actions";

// 카드는 0~2, 3은 "잘했어요" 화면이다. (S7, 결정 11) 그 뒤로는 아무것도 없다.
const DONE = 3;
// 이만큼(px) 밀어야 다음 카드로 넘어간다. 덜 밀면 제자리로 돌아온다.
const SWIPE_DISTANCE = 60;

type Phase = "idle" | "dragging" | "returning";
// S6 영상 카드 상태: 재생 중 / 다른 영상으로 바꾸는 중 / 두 번 바꿔도 실패
type VideoStatus = "playing" | "replacing" | "failed";
const MAX_REPLACEMENTS = 2;
type Offset = { x: number; y: number };

// 앞으로 가는 쪽(위·왼쪽)으로 민 만큼만 카드를 움직인다. 뒤로 가는 쪽은 0.
function forwardOffset(dx: number, dy: number): Offset {
  if (Math.abs(dy) > Math.abs(dx)) return { x: 0, y: Math.min(dy, 0) };
  return { x: Math.min(dx, 0), y: 0 };
}

// mode "today": 오늘 칸 (끝에 "잘했어요", 행동 기록, 영상 자동 교체)
// mode "past": 지난 칸 다시 보기 (S9) — 끝에는 "피드 보기"만. 카드 기록·영상 교체는 하지 않는다.
export default function CardViewer({ entry, mode = "today" }: { entry: FeedEntry; mode?: "today" | "past" }) {
  // 오늘 칸을 다시 열면 항상 카드 1부터 (결정 11)
  const [step, setStep] = useState(0);
  const next = () => setStep((s) => Math.min(s + 1, DONE));

  // PC: 키보드 아래 화살표로도 넘긴다. (결정 10)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      setStep((s) => Math.min(s + 1, DONE));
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
    if (e.type === "pointerup" && distance >= SWIPE_DISTANCE && step < DONE) {
      next();
      setOffset({ x: 0, y: 0 });
      setPhase("idle");
    } else {
      setOffset({ x: 0, y: 0 });
      setPhase(distance > 0 ? "returning" : "idle");
    }
  }

  const { sutra, idiom } = entry.cards;

  // S8: 카드가 보일 때마다(card_view), "잘했어요"에 닿았을 때(done) 한 번씩 남긴다.
  //     개발 모드에서 효과가 두 번 돌아도 한 번만 남도록 이미 남긴 단계를 기억한다.
  const tracked = useRef(new Set<number>());
  const firstVideoId = useRef(entry.cards.video.id);
  useEffect(() => {
    if (mode !== "today" || tracked.current.has(step)) return;
    tracked.current.add(step);
    if (step === 0) track({ type: "card_view", payload: { order: 1, kind: "sutra", content_id: entry.cards.sutra.id } });
    if (step === 1) track({ type: "card_view", payload: { order: 2, kind: "video", content_id: firstVideoId.current } });
    if (step === 2) track({ type: "card_view", payload: { order: 3, kind: "idiom", content_id: entry.cards.idiom.id } });
    if (step === DONE) track({ type: "done" });
  }, [step, mode, entry.cards.sutra.id, entry.cards.idiom.id]);

  // 영상 바꾸기 (S6, 결정 9)
  const [video, setVideo] = useState<Video>(entry.cards.video);
  const [replacements, setReplacements] = useState(entry.videoReplacements ?? 0);
  const [videoStatus, setVideoStatus] = useState<VideoStatus>("playing");
  const replacing = useRef(false);

  async function onVideoError(failed: Video) {
    if (replacing.current || failed.id !== video.id) return;
    // 이미 두 번 바꿨으면 더 바꾸지 않고 안내 문구를 보여 준다. "다음"은 그대로 눌린다.
    // 지난 칸은 다시 고르지 않는다(DB 함수는 오늘 칸만 바꾼다). 바로 안내 문구를 보여 준다.
    if (mode === "past" || replacements >= MAX_REPLACEMENTS) {
      setVideoStatus("failed");
      return;
    }
    replacing.current = true;
    setVideoStatus("replacing");
    try {
      const [year, month] = entry.day.split("-").map(Number);
      const result = await replaceVideo({
        anonId: ensureAnonId(),
        sessionId: ensureSessionId(),
        failedVideoId: failed.id,
        exclude: receivedIds(readMonthFeed(year, month)).videos,
      });
      if (result.ok) {
        // 브라우저에 저장된 오늘 칸의 영상도 새 영상으로 바꾼다.
        saveReplacedVideo(entry.day, result.video, result.replacements);
        setVideo(result.video);
        setReplacements(result.replacements);
        setVideoStatus("playing");
      } else {
        setVideoStatus("failed");
      }
    } catch {
      setVideoStatus("failed");
    } finally {
      replacing.current = false;
    }
  }

  return (
    <section className="space-y-4" data-testid="card-viewer" data-step={step + 1}>
      <p className={`text-sm text-stone-600 ${step === DONE ? "hidden" : ""}`}>
        {Math.min(step + 1, 3)} / 3 · {entry.emotions.join(" · ")} / {entry.situation}
        <span className="ml-2 text-xs text-stone-400">휴대폰은 위·왼쪽으로 밀어 넘겨요</span>
      </p>

      {step === DONE ? (
        mode === "today" ? <DoneScreen /> : <PastEnd />
      ) : (
        <>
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
            {step === 1 && (
              <VideoCard
                key={`${video.id}:${video.video_id}`}
                video={video}
                status={videoStatus}
                onError={onVideoError}
                swiped={swiped}
              />
            )}
            {step === 2 && <IdiomCard idiom={idiom} />}
          </article>

          {/* 뒤로 가는 버튼은 두지 않는다. */}
          <button
            type="button"
            data-testid="next"
            onClick={next}
            className="w-full rounded-lg bg-stone-900 py-3 font-semibold text-white"
          >
            다음 <span className="text-sm font-normal opacity-70">(↓)</span>
          </button>
        </>
      )}
    </section>
  );
}

// 세 번째 카드 다음: 따뜻한 인사로 끝낸다. 다음 카드나 "더 보기"는 없다. (S7, 결정 11)
// S8: "조금 나아졌어요"를 누르면 "고마워요"로 바뀌고 다시 누를 수 없다.
// S9: 지난 칸의 끝. "잘했어요" 문구 없이 "피드 보기"만.
function PastEnd() {
  return (
    <div data-testid="past-end" className="rounded-xl border border-stone-300 bg-white p-6">
      <Link
        href="/"
        data-testid="go-feed"
        className="block w-full rounded-lg bg-stone-900 py-3 text-center font-semibold text-white"
      >
        피드 보기
      </Link>
    </div>
  );
}

function DoneScreen() {
  const [felt, setFelt] = useState(false);
  return (
    <div data-testid="done" className="space-y-6 rounded-xl border border-stone-300 bg-white p-6 text-center">
      <p className="text-lg leading-relaxed">
        잘했어요. 불안할 때 또 찾아오세요.
        <br />
        언제든 열려 있답니다.
      </p>
      <button
        type="button"
        data-testid="feel-better"
        disabled={felt}
        onClick={() => {
          if (felt) return;
          setFelt(true);
          track({ type: "feel_better" });
        }}
        className="block w-full rounded-lg border border-stone-900 py-3 font-semibold disabled:border-stone-300 disabled:text-stone-500"
      >
        {felt ? "고마워요" : "조금 나아졌어요"}
      </button>
      <Link
        href="/"
        data-testid="go-feed"
        className="block w-full rounded-lg bg-stone-900 py-3 font-semibold text-white"
      >
        피드 보기
      </Link>
    </div>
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
// S6: 유튜브 IFrame API의 onError(삭제·비공개·임베드 막힘)를 받아 onError로 알린다.
//     릴스는 오류를 알려 주지 않아서 바꾸지 않는다(결정 9 "나중에 할 것").
function VideoCard({
  video,
  status,
  onError,
  swiped,
}: {
  video: Video;
  status: VideoStatus;
  onError: (failed: Video) => void;
  swiped: React.RefObject<boolean>;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [controlling, setControlling] = useState(false);
  const [muted, setMuted] = useState(true);
  const isReel = video.platform === "instagram_reels";

  const reportError = useEffectEvent(() => onError(video));
  useEffect(() => {
    if (isReel) return;
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      let data: { event?: string } | null = null;
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (data?.event === "onError") reportError();
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isReel]);

  // 유튜브 플레이어에게 "상태를 알려 달라"고 말해 둔다. 그래야 오류(onError)를 보내 준다.
  function listen() {
    frame.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: video.id, channel: "widget" }),
      "*",
    );
  }

  if (status !== "playing") {
    return (
      <div data-testid="card-video" className="space-y-3">
        <p className="text-xs text-stone-500">2. 명언·명대사 영상</p>
        <div
          data-testid="video-status"
          data-state={status}
          className="flex aspect-video w-full items-center justify-center rounded bg-stone-100 text-stone-600"
        >
          {status === "replacing" ? "다른 영상으로 바꾸는 중…" : "영상을 불러오지 못했어요"}
        </div>
      </div>
    );
  }

  function toggleSound() {
    if (swiped.current || isReel) return;
    const func = muted ? "unMute" : "mute";
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
    setMuted(!muted);
  }

  return (
    <div data-testid="card-video" className="space-y-3">
      <p className="text-xs text-stone-500">2. 명언·명대사 영상</p>
      <div className="relative mx-auto w-full" data-testid="video-status" data-state="playing">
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
            onLoad={listen}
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
