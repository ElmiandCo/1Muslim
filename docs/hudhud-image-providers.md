# HudHud image-provider fallbacks (1Muslim.Live)

The production image route remains `GET /api/web-search/images?q=<public topic>`. No frontend API keys or additional UI surfaces. HudHud's original scene/subject verification remains mandatory for EVERY provider result; title matching is not a guarantee that the pixels depict the topic.

## Wired sources

- **Brave Image Search:** already configured as `BRAVE_SEARCH_API_KEY` in Vercel. Strict SafeSearch. One call can return up to 60 candidates. This is the first provider.
- **Openverse:** keyless public, CC-licensed media; searches only public topics. Requires a commercially reusable license, image link and attribution metadata.
- **Wikimedia Commons:** existing keyless, commercially reusable licensed-media fallback. Honors license, artist and Commons file URL.
- **Pexels:** adapter is ready; activates only after `PEXELS_API_KEY` is installed as a **sensitive server-only Vercel environment variable** for production and preview. Obtain the key under your own Pexels API account, and review its API/photo terms before activating.
- **Unsplash:** adapter is ready; activates only after `UNSPLASH_ACCESS_KEY` is installed server-side as a sensitive Vercel environment variable. Observe Unsplash hotlinking, photographer credit and API rate-limit policies.
- **Google Custom Search JSON API (legacy only):** the optional `GOOGLE_CUSTOM_SEARCH_API_KEY` + `GOOGLE_CUSTOM_SEARCH_CX` adapter is disabled unless an *already active* customer supplies both. **Google closed this service to new customers and plans to end it January 1, 2027; this adapter stops calling it on that date.** Do not sign up for this API as a new user.

Only short public search subjects, not speech audio or personal profile data, leave the app. Rate-limited through the existing shared `claimSearchQuota` check before calling the route; warm-instance results/inflight work are cached. Each provider has its own timeout, and one provider failure does not prevent the others from returning sourced results.

## Search behavior

1. Search Brave, with a larger candidate pool.
2. If there are fewer than 10 strict relevant matches, try keyless Openverse.
3. Still too few? Request available Pexels, Unsplash and (if valid) legacy Google adapters concurrently.
4. Search Commons when the Brave result was thin or fewer than six relevant images remain.
5. Interleave provider candidates and apply **the existing HudHud source/subject, product-model, animal, named-person and place guards** to the combined list. No inaccurate photo is substituted to fake success.

Photo source, page link, creator, and license metadata are returned so the existing frontend can credit sources and link back. Results are bounded at 15 verified captions per public topic; scene-specific source checks can further reject them. **Zero images remains possible** for very niche or precise subjects, expired sources, failed upstream services, or insufficient quotas. That is preferable to falsely showing an unrelated photo. Do not market any system as guaranteed to retrieve a photograph for every query.

## How to activate keys

Set each approved provider's key as a **server-only sensitive** environment variable in the Vercel project, without using a `NEXT_PUBLIC_` prefix; configure production and preview scopes. Trigger a new deployment so the keys are available to serverless functions. No change to user-facing Home layout or the existing pricing/auth controls is needed.

Unit regressions: `node scripts/hudhud-multi-provider-images.test.mjs`; integrated build preflight runs it before `next build`.
