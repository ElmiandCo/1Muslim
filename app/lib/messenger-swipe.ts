export type SwipeSide = 'start' | 'end' | null;
export type SwipeAxis = 'pending' | 'horizontal' | 'vertical';
export const SWIPE_REVEAL = 144;
export function swipeAxis(dx: number, dy: number): SwipeAxis {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return 'pending';
  if (Math.abs(dx) > Math.abs(dy) * 1.35) return 'horizontal';
  if (Math.abs(dy) >= Math.abs(dx)) return 'vertical';
  return 'pending';
}
export function swipeOffset(side: SwipeSide): number {
  return side === 'start' ? SWIPE_REVEAL : side === 'end' ? -SWIPE_REVEAL : 0;
}
export function clampSwipe(offset: number): number {
  return Math.max(-SWIPE_REVEAL, Math.min(SWIPE_REVEAL, offset));
}
export function settleSwipe(side: SwipeSide, dx: number): SwipeSide {
  if (Math.abs(dx) < 42) return side;
  if (side === 'start' && dx < 0 || side === 'end' && dx > 0) return null;
  return dx > 0 ? 'start' : 'end';
}
