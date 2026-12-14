// 오늘 칸을 채울 때 고르는 칩 (decisions.md 결정 4, slices.md 공통 값)
// DB의 is_valid_emotions / is_valid_situations와 같은 목록이어야 한다.
export const EMOTIONS = ["좌절", "분노", "체념", "무기력", "불안", "막막함", "자책", "외로움", "초조함"] as const;
export const SITUATIONS = ["일·직장", "시험·취업", "관계", "건강", "돈·미래", "이별·상실", "잠 못 드는 밤", "그냥"] as const;

export const MAX_EMOTIONS = 3;
