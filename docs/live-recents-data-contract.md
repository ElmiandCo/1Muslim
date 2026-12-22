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

### Owner pin contract (review only)
The schema review exposes `live_recents_set_pin(id, pinned)` to authenticated
callers only. It derives the owner from `auth.uid()`, locks the same preference
row as producers and consent changes, rejects unknown/disabled owners, changes
only the reference's pin bit, and trims ordinary completed references on unpin.
No arbitrary owner parameter, source version changes or domain deletion. An
old reference may disappear from the ordinary list on unpin. Refresh the
owner's authorized projection after successful pin/unpin; quiet producer
metric updates cannot clear pins or recreate missing references. This is not
wired to a UI, migration or database. Manual removal/replay tombstones and
bounded exempt retention remain unresolved.

### Disposable database validation
Corrected single-dollar function-body delimiters in the trim and pin routines.
The Node suite includes a delimiter regression assertion; that check is not a
PostgreSQL parser. A separate `scripts/live-recents-disposable-db.sql` fixture
is intended for a new isolated PostgreSQL cluster (never production), creates
mock auth roles and two synthetic owners, applies the review SQL, and checks
grants, owner isolation, 50-item trimming, pin ownership, quiet stale-event
rejection and clear-generation isolation. Run it only in a fresh throwaway
cluster/database named live_recents_test. The fixture is not a substitute for
real Supabase RLS, concurrency and authenticated device integration tests.

### Optional progress constraint
The first disposable PostgreSQL run at 27de22a4 passed all eight Node tests but
failed on an image/running row with progress 20 at an unnamed table CHECK.
That specific failure is not explained by the source expression alone. Separate
inspection found a definite NULL-progress defect: SQL three-valued logic makes
false AND NULL false for non-creative kinds. Named progress and timestamp
constraints now make a subsequent failure diagnosable. The review schema now
explicitly permits NULL for all kinds; measured non-NULL progress is still
restricted to creative jobs and valid status ranges. The fixture also asserts
indeterminate creative progress, measured running progress and rejected invalid
progress inputs. This is a candidate fix, not evidence of passing database CI.

### Optional engagement metrics constraint
The subsequent real PostgreSQL run at d1504525 (job 156449531278) again
failed on a running image with progress 20 and NULL likes/comments. Both
count expressions previously combined a NULL comparison with a false
kind predicate; under SQL three-valued logic the CHECK is false for
non-post rows even when counts are absent. Explicit NULL alternatives
are now used for both named count CHECKs; actual non-NULL metrics remain
restricted to posts and nonnegative values. The fixture tests absent and
zero counts, rejects negative/post-inapplicable counts via the RPC, and
asserts the exact table CHECK for invalid direct inserts in the disposable
cluster. PostgreSQL CI at the new exact head must still pass. No production
migration or permission changes are included.

### Verified PostgreSQL baseline and concurrent race checks
At exact head 82579353, PostgreSQL 16 CI job 156451687456 passed all 8
Node tests and the disposable SQL role, retention, replay and count checks.
The next candidate adds two real simultaneous connection tests: one producer
waits on another producer's owner lock before trimming to 50 while preserving
pinned/active rows, and a stale-generation producer waits on a clear operation
before being rejected. Both tests require evidence of lock contention via
pg_stat_activity; neither uses a production database. The new head must pass
before these concurrency cases are considered verified. Explicit item removal,
meaningful replay after trim, bounded exempt retention, real Supabase RLS and
producer/resolver/UI remain open.

### Guest isolation (review only)
Supabase anonymous sign-ins use the authenticated role and may have a real auth UID. The projection now denies anonymous JWTs in read policies and consent/pin RPCs, and checks the authoritative auth.users.is_anonymous flag for consent, pin and trusted producer writes. This is an explicit no-guest persistence policy, not a separate guest history store. The disposable fixture adds synthetic anonymous JWT/account coverage; real Supabase HTTP/RLS and guest-to-permanent account transition tests are still required. Existing valid nonanonymous owners retain their consent and history. No production activation is included.

### Individual removal and bounded replay protection (schema review)
The owner-only `live_recents_remove(id)` routine removes only the selected
activity reference (including a pinned or active reference), never its post,
file or generation job. The same owner lock guards producer writes, pinning,
removal and consent. Internal opaque replay fences reject later meaningful or
quiet events for removed IDs. No direct table access is granted to clients or
service producers; RLS is enabled. Clear and consent revocation purge fences
and rotate the generation. A per-owner 512-fence bound compacts to the newest
256 only after rotating the generation, which invalidates delayed events
from the discarded generation. The trusted producer MUST preserve the
original event generation on retry, not capture a new one for an old job;
this trade-off may reject old in-flight events for other activities after
compaction. This is not a production migration or mounted feature. The
scratch PostgreSQL fixture checks cross-owner/anonymous denial, single-item
removal, active/pinned reference removal, both kinds of replay, bounded
compaction, clear and privilege isolation. Exact new-head CI must pass.

### Ordinary trim replay fence (review only)
A quiet replay was already rejected after ordinary retention trim, but a
higher-version meaningful replay of the same opaque activity ID could recreate
an evicted row. Ordinary trim now deletes only eligible references and
atomically records their IDs in the existing private replay fence table.
Explicit removal and trim share one bounded compaction routine under the
same owner preference lock. Clear/disable purges all fences. A genuinely new
action must have a new activity ID; a delayed status or metric event must
retain its original action ID and generation.
When the combined fence count exceeds 512, rotate the generation before
compacting to 256. This extends the existing trade-off to high-volume ordinary
retention: older in-flight events for otherwise retained jobs may be rejected.
Producers must reconcile current authoritative jobs under a newly authorized
action rather than retagging delayed events. The disposable fixtures exercise
meaningful replay after trim, trim-triggered compaction, concurrent producer
trim fences and clear. No migration, production activation, mounted producer
or device proof is included; exact new-head PostgreSQL CI is required.

### Minimum current-session request producer boundary
The shipped #2127 drawer already renders requestActivity/requestSessionId, but
neither production header passes these props; no activity rows can appear.
This slice adds the actual per-request lease controller and a React scope adapter
without another drawer, database, browser-storage key, telemetry or network call.
It is NOT mounted yet. The shared Home owner must mount this narrow interface:

- Guest: `const activity=useHomeRequestActivity(null)` in SearchGuestLanding;
  pass `activity.requestActivity` and `activity.requestSessionId` to the
  existing HomeDrawerHeaderEntry, and `activity.begin` as a stable callback to
  SearchGuestHudHudHome. Do not capture drafts, interim voice, local commands,
  excluded/private-mode work or speculative prefetch.
- Start one lease exactly at the existing real foreground /api/discover/ask
  request boundary, next to the existing AbortController/setThinking(true),
  after local commands, greetings and empty-input early returns. Pass true only
  for an eligible non-private request. Never pass q, raw speech, text, answer,
  image URL, manifest or a persistent identifier to the producer.
- The original async closure finishes its own lease exactly once: completed only
  after an accepted actual answer (including the actual accepted local photo
  fallback); failed for a quota rejection, missing/failed reply or other real
  failure; cancelled in abort/reset/effect cleanup. A stale completion must not
  touch a replacement. No lease means do not track, not do not run the request.
  Keep all current thinking, playback, narration, provider and audio behavior.
- Member: mount only under the verified current nonanonymous owner, use undefined
  while identity is unresolved; use the existing authorized opt-in result, not
  a guess, and never copy consent or rows across account generations. Without
  verified consent, the generic active status only is visible and no terminal
  history remains. With consent, bounded current-session generic statuses are
  retained (not durable cross-session history). No recording or private text.
- Drawer close is not a request cancellation; account/consent changes, unmount
  and pagehide revoke the old leases. BFCache restore creates a fresh empty
  scope, never retags an old async callback. The UI may display at most 12
  current-session rows. Full 50-item durable references remain a separate,
  reviewed server projection, not this in-memory adapter.
- Test actual mounted guest and authenticated member paths, fast replacement,
  failed/quota/abort/clear, private exclusion, opt-out and account changes,
  iPhone Safari/desktop, then exact integrated CI and Vercel before release.
  Presentation restoration remains separate until an authorized real manifest
  resolver exists. No fabricated cards, no regeneration or autoplay.

### Actual Home integration candidate (current main)
After the shared HudHud writer completed its active pass, the narrow coordinated
mount was added in existing #2221, not a second drawer or branch. Guest
SearchGuestLanding and member SearchMemberHome now pass scoped state to the
existing drawer and the same begin callback to the actual request owner.
Guest SearchGuestHudHudHome binds at the real foreground fetch; member
ProfileImmersiveStage binds one original lease to the actual AbortController.
Early committed member voice and its subsequent effect share that exact lease.
Personal chat, profile avatar, local-only operations and speculative prefetch
are excluded. Maintenance, quota and failed replies are not successes.
Member scope is verified by the existing getUser and revoked on auth events;
no member terminal history is retained until dedicated activity-history consent
and durable projection are actually available. Guest terminal rows remain
ephemeral (up to 12). Source contracts and controller fixtures exercise these
boundaries; full exact-head builds and actual browser/device acceptance remain.
No change to provider calls, voice playback, capture, route payload, payment,
hosted schema or public saved-chat endpoint. This is not deployed yet.
