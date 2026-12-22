/** Alternate only on a new opening; keep the closing edge stable. */
export function syncHomeDrawerMotion(previous, open) {
  if (previous.open === open) return previous;
  const side = open && previous.hasOpened
    ? (previous.side === "left" ? "right" : "left")
    : previous.side;
  return { open, side, hasOpened: previous.hasOpened || open };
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
