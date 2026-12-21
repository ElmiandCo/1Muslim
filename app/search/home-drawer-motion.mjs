/** Alternate only on a new opening; keep the closing edge stable. */
export function syncHomeDrawerMotion(previous, open) {
  if (previous.open === open) return previous;
  const side = open && previous.hasOpened
    ? (previous.side === "left" ? "right" : "left")
    : previous.side;
  return { open, side, hasOpened: previous.hasOpened || open };
}
