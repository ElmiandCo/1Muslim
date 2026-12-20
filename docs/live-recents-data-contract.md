# Live ReCents first contract (#2220)
The projection is deliberately independent of account authentication, persistence,
content resolution, event producers and sidebar UI. It is not mounted and does
not capture user behavior. Implement the following in reviewed follow-up slices:

- Owner-scoped, server-authorized event projection and realtime subscription:
  stable activity ID, kind, status, monotonic version, activity/updated time,
  pin/unread and bounded optional metrics. Store typed target references, not
  arbitrary URLs or raw transcripts; resolve and reauthorize on preview/open.
- Post counts from the existing PuLsE source; update quietly, no per-like rows.
  Generation status from the actual image/video/character/export job source,
  no synthetic percentages; verified ready is the only completion source.
- The first two entries must correspond to actual events, not seed fiction.
  Generic setup event only when consent permits; never store Shahada audio,
  transcript or a religious-identity inference. Private-mode prompts, password,
  tokens and raw analytics are excluded.
- Persist history only with clear user choice, owner-scoped RLS, bounded writes,
  replay/dedup, validated cross-session deletion controls, and two-account +
  anonymous isolation tests. Use an owner-scoped transaction to calculate and
  remove expired *activity references* without touching underlying entities.
  The pure module's expiredActivityIds are informational, not a delete command.
- Use the 45/50 thresholds in the drawer and full activity page; pinned and
  active items sit separately. Coalesce count updates, preserve scroll and
  announce status changes only when meaningful.
- Coordinate #2207, #2184, #2211, #2163 and #2212 before writing their surfaces.
  No Supabase migrations or production data changes in this first PR.
