/**
 * Pure, in-memory decision support for spoken requests about pictures.
 * This module never accesses the mic, saves transcripts, calls the network,
 * or changes Search Home. The existing search owner retains submission and
 * image safety/source controls. Pending confirmations belong to the current
 * conversation only, not localStorage, analytics or an account record.
 */
import {hudHudLatestVoiceIntent} from "./hudhud-smart-speech.mjs";

export type HudHudPendingVisual = Readonly<{
  subject: string;
  query: string;
  prompt: string;
}>;
export type HudHudVisualFollowup =
  | {kind: "submit"; query: string}
  | {kind: "cancel"}
  | {kind: "new-turn"}
  | {kind: "await"};

const simplify = (input: string) => input
  .trim().replace(/\s+/gu, " ").replace(/[.?!]+$/gu, "").trim();

// Confirm only conversational/ambiguous picture requests. Clear commands
// like "show me pictures of dogs" already go through the existing search owner.
const VISUAL_QUESTION = /^(?:(?:okay|ok|all right|alright)[,\s]+)?(?:can|could|would)\s+(?:we|you)\s+(?:(?:please|maybe)\s+)?(?:look\s+at|see|view|have|find|show(?:\s+me)?)\s+(?:(?:some|a\s+few|the)\s+)?(?:photos?|pictures?|images?)\s+(?:of|for)\s+(.+)$/i;
const VISUAL_STATEMENT = /^(?:(?:okay|ok|all right|alright)[,\s]+)?(?:i|we)\s+(?:see|want\s+to\s+see|would\s+like\s+to\s+see)\s+(?:(?:some|a\s+few|the)\s+)?(?:photos?|pictures?|images?)\s+(?:of|for)\s+(.+)$/i;
const UNSAFE_SUBJECT = /(?:\b(?:password|passcode|api\s*key|access\s*token|social\s*security|ssn|credit\s*card|bank\s*account|private\s*message|email\s*address|home\s*address)\b|https?:\/\/|[\r\n])/i;

/** Returns a prompt and proposed query; NEVER auto-submits. */
export function hudHudVisualConfirmationProposal(raw: string): HudHudPendingVisual | null {
  // A same-breath correction replaces an earlier cat/animal/city picture
  // request before deciding whether to ask for permission. Never confirm a
  // stale subject or concatenate two distinct intentions into one query.
  const corrected=hudHudLatestVoiceIntent(raw);
  if (corrected.length > 300) return null;
  const utterance = simplify(corrected);
  // A polite but unambiguous request is already permission to show the subject.
  if(/^(?:can|could|would) you (?:please )?show me (?:some )?(?:photos?|images?|pictures?) of /i.test(utterance))return null;
  const match = utterance.match(VISUAL_QUESTION) ?? utterance.match(VISUAL_STATEMENT);
  if (!match) return null;
  const subject = simplify(match[1]);
  if (!subject || subject.length > 85 || UNSAFE_SUBJECT.test(subject)) return null;
  if (/^(?:it|that|them|this|something|anything|everything)$/i.test(subject)) return null;
  if (/\b(?:and|but|or|because|if|with|for)\s*$/i.test(subject)) return null;
  return {
    subject,
    query: "images of " + subject,
    prompt: "Yes, I can look for images of " + subject + ". Would you like me to show them?"
  };
}

/**
 * Resolve the very next completed user turn ONLY when a pending prompt exists.
 * Any new topic must abandon the previous confirmation, never trigger an old
 * request when the speaker says "yes" in an unrelated sentence.
 */
export function hudHudVisualConfirmationFollowup(
  pending: HudHudPendingVisual | null,
  raw: string
): HudHudVisualFollowup {
  if (!pending) return {kind: "new-turn"};
  const answer = simplify(raw).toLowerCase();
  if (!answer) return {kind: "await"};
  if (/^(?:yes|yeah|yep|sure|please|okay|ok|absolutely|go\s+ahead|show\s+me|show\s+them|do\s+it)(?:\s+(?:please|go\s+ahead|show\s+me|show\s+them|do\s+it|now|thanks|thank\s+you))?$/.test(answer)) {
    return {kind: "submit", query: pending.query};
  }
  if (/^(?:no|nope|nah|not\s+now|not\s+yet|never\s+mind|cancel|stop|don't|do\s+not)(?:\s+(?:please|thanks|thank\s+you))?$/.test(answer)) {
    return {kind: "cancel"};
  }
  // An interruption such as "wait" leaves the confirmation uncommitted.
  if (/^(?:wait|hold\s+on|one\s+second|just\s+a\s+second)(?:\s+please)?$/.test(answer)) {
    return {kind: "await"};
  }
  return {kind: "new-turn"};
}

/**
 * Speech-boundary driven caption, capped to one or two visible words.
 * The full narration remains in its existing accessible transcript; this
 * ephemeral stage never mutates the response or stores recognized speech.
 */
export function hudHudTwoWordCaption(
  narration: string, spokenChar: number, showLast = false
): string {
  const words = [...narration.matchAll(/\S+/gu)];
  if (!words.length) return "";
  if (!showLast && (!Number.isFinite(spokenChar) || spokenChar < 0)) return "";
  const offset = showLast ? narration.length : Math.max(0, Math.min(narration.length, Math.floor(spokenChar)));
  let current = 0;
  for (let i = words.length - 1; i >= 0; i--) {
    if ((words[i].index ?? 0) <= offset) { current = i; break; }
  }
  const first = Math.floor(current / 2) * 2;
  return words.slice(first, first + 2).map(match => match[0]).join(" ");
}
