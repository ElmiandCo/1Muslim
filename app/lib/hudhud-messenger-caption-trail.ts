/**
 * Returns stable word identities for a rolling on-screen speech trail.
 *
 * Interim browser ASR frequently replaces the whole sentence with a corrected
 * transcript. By keying words by their original position and text, unchanged
 * words keep their CSS fade clock; genuinely corrected words animate again.
 * This is presentation-only: consumers retain complete utterances separately.
 * No speech recording, network calls, session persistence or personal history.
 */
export type HudHudMessengerWord = Readonly<{
  index: number;
  text: string;
  key: string;
}>;

export function hudHudMessengerCaptionWords(raw: string, maxWords = 48): HudHudMessengerWord[] {
  const input = raw.trim().slice(0, 2400);
  if (!input) return [];
  const matched = [...input.matchAll(/\S+/gu)];
  const capped = matched.slice(-Math.max(1, Math.min(80, Math.floor(maxWords)||48)));
  const offset = matched.length - capped.length;
  return capped.map((item, idx) => ({
    index: offset + idx,
    text: item[0],
    key: (offset + idx) + ":" + item[0],
  }));
}
