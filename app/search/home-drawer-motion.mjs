/** The menu now has a single predictable left edge. */
export function syncHomeDrawerMotion(previous, open) {
  if (previous.open === open && previous.side === "left") return previous;
  return { open, side: "left", hasOpened: previous.hasOpened || open };
}

/** Track only deliberate leftward drag; a short drag snaps back. */
export function drawerDragOffset(dx,dy,width) {
  if (![dx,dy,width].every(Number.isFinite)||width<=0||dx>=0||Math.abs(dx)<Math.abs(dy)*1.3) return 0;
  return Math.max(-width,dx);
}
export function drawerShouldClose(dx,dy,elapsedMs,width) {
  const offset=drawerDragOffset(dx,dy,width);
  if (!Number.isFinite(elapsedMs)||elapsedMs<0||offset===0) return false;
  return -offset>=width*.38||(-offset>=48&&-offset/Math.max(1,elapsedMs)>=.55);
}

/** A mount guard only; server-side auth/RLS is still authoritative. */
export function drawerPrivateScope(open, guest, ownerId) {
  return open && !guest && typeof ownerId === "string" && ownerId.trim() ? ownerId : null;
}

/** Only explicitly known boundary transitions override native Tab. */
export function drawerBoundaryFocus(position, reverse) {
  if (position === "opener") return reverse ? "last" : "first";
  if (position === "first" && reverse) return "opener";
  if (position === "last" && !reverse) return "opener";
  return null;
}

/** A short, deliberate horizontal touch; leave vertical scrolling/pinch alone.
 * Open/close is decided by the existing alternating drawer state, not by audio. */
export function drawerSwipeDirection(dx,dy,elapsedMs){
  if(![dx,dy,elapsedMs].every(Number.isFinite)||elapsedMs<0||elapsedMs>800)return null;
  if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.5)return null;
  return dx<0?"left":"right";
}
