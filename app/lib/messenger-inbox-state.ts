export type InboxKind = "direct" | "group";
export type InboxState = {
  thread_kind: InboxKind; thread_id: string; pinned: boolean; muted: boolean;
  manual_unread: boolean; read_at: string | null; recover_until: string | null;
  history_hidden_before: string | null; server_now: string;
};
export const RECOVERY_MS = 24 * 60 * 60 * 1000;
export const inboxKey = (kind: InboxKind, id: string) => kind + ":" + id;
export const dateMs = (value?: string | null) => {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : 0;
};
export function inboxVisibility(state: InboxState | undefined, activity: string | undefined, now: number) {
  const until = dateMs(state?.recover_until);
  const recovering = until > now;
  // An expired snapshot must never make a deleted row reappear before the next RPC.
  const cutoff = Math.max(dateMs(state?.history_hidden_before), until && !recovering ? until - RECOVERY_MS : 0);
  return { recovering, cutoff, visible: !recovering && (!cutoff || dateMs(activity) > cutoff) };
}
export function inboxUnread(state: InboxState | undefined, activity: string | undefined, unread: number, cutoff: number) {
  if (state?.manual_unread) return true;
  if (dateMs(state?.read_at) && dateMs(activity) <= dateMs(state?.read_at)) return false;
  // Old cached counts cannot be trusted after a permanent cutoff. Show a dot
  // only when there is known newer activity, never a stale pre-cutoff count.
  return cutoff ? unread > 0 && dateMs(activity) > cutoff : unread > 0;
}
export function recoveryLabel(until: string | null | undefined, now: number) {
  const minutes = Math.max(0, Math.ceil((dateMs(until) - now) / 60000));
  if (!minutes) return "Recovery ended";
  if (minutes < 60) return minutes + "m remaining";
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m remaining";
}
