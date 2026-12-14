// 오늘 칸을 채울 때 고르는 칩 (decisions.md 결정 4, slices.md 공통 값)
// DB의 is_valid_emotions / is_valid_situations와 같은 목록이어야 한다.
export const EMOTIONS = ["좌절", "분노", "체념", "무기력", "불안", "막막함", "자책", "외로움", "초조함"] as const;
export const SITUATIONS = ["일·직장", "시험·취업", "관계", "건강", "돈·미래", "이별·상실", "잠 못 드는 밤", "그냥"] as const;

export const MAX_EMOTIONS = 3;

// 피드의 채운 칸 바탕색: 고른 기분 중 첫 번째 기분의 색 (slices.md S7, 결정 10)
// 기능 확인용으로 정한 색이다. 〔가정〕 Tailwind가 찾을 수 있게 클래스 이름을 통째로 적는다.
export const EMOTION_COLORS: Record<(typeof EMOTIONS)[number], string> = {
  좌절: "bg-rose-200",
  분노: "bg-red-300",
  체념: "bg-stone-300",
  무기력: "bg-slate-300",
  불안: "bg-amber-200",
  막막함: "bg-sky-200",
  자책: "bg-violet-200",
  외로움: "bg-indigo-200",
  초조함: "bg-orange-200",
};

export function emotionColor(emotion: string | undefined): string {
  return (emotion && EMOTION_COLORS[emotion as keyof typeof EMOTION_COLORS]) || "bg-stone-200";
}
