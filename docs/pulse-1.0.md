# PuLsE 1.0 · #2158
## Implemented
- Five compact views (discovery, feed, detail, composer, search); 21 original topic artworks, gradients when a post has no image, explicit topic follows and account-based ranking.
- Shared existing public community posts, comments (including images), reactions, profile, follows, and Messenger; no second identity or social graph.
- Persistent titles, post text, AI multi-topic classification with local fallback, individual prophet aliases, public author search/disambiguation, authenticated unique view counts, private topic preferences.
- HudHud typed/voice commands open PuLsE, show latest posts or posts by a person, search topics, and open a private Home draft. Optional browser dictation, explicit AI writing suggestions, image upload or existing consent-gated HudHud image studio, and explicit publish only.
- No arbitrary third-party image republication or sacred portraits; original category artwork is used, and user-selected images stay attached to their posts.
## Database
The additive migration pulse_topic_metadata was applied to the existing Supabase project as version 20261213190103. Verified: 114 existing posts preserved, five metadata columns, both new tables RLS-enabled, three owner-only interest policies, no anon/authenticated direct viewer-identity access, count RPC restricted to service role. Migration filename matches the applied history.
## Release gates
Existing app and paid access rules are unchanged. PR must pass exact-head CI, preview and integration review before production. A real signed-in mobile publish/comment/follow and voice/image flow still needs runtime smoke verification. For You ranks a bounded loaded candidate set; explicit topic and following search use server filters. View counts are unique signed-in viewers, not anonymous impressions.

## Explicit post and interaction attribution (owner-approved Dec 13)
- Live migration 20261213194658 adds indexed, generated and stored `ummah_feed_posts.post_type` (pulse or community) and non-null `interaction_source` to comments, post reactions (likes/saves), shares, comment likes/dislikes and PuLsE unique views. Existing 114 posts and all interaction rows were preserved; historical sources are unknown where no evidence exists.
- API returns post_type and supports optional post_type filter. Shared clients report the actual surface (pulse, profile, community, home, hudhud); older clients fall back to same-origin referrer or unknown. No raw referrers stored. PuLsE view source is server-fixed. This is best-effort attribution, not authorization or an immutable event log. Likes/saves are current active rows; unlike/unsave deletes, and unique views preserve first attribution. A community post can receive an interaction from PuLsE and vice versa without duplicate reaction counts.
- App wiring remains in PR #2159 pending exact-head CI, preview and mobile smoke; the database schema is already live.
