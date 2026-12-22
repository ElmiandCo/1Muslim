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
