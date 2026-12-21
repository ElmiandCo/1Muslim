# HudHud image-provider fallbacks (1Muslim.Live)

The production image route remains `GET /api/web-search/images?q=<public topic>`. No frontend API keys or additional UI surfaces. HudHud's original scene/subject verification remains mandatory for EVERY provider result; title matching is not a guarantee that the pixels depict the topic.

## Wired sources

- **Google Images via Serper (new pilot):** server-only `SERPER_API_KEY`; set `HUDHUD_SERPER_IMAGES=off` to disable. One request returns up to ten candidates, with a separate shared 100-call daily ceiling. Google-hosted thumbnails or known Wikimedia/Flickr media only; results link to their publisher, never assert a license, and cannot be exported without verified reuse rights. SafeSearch requested and existing mandatory relevance/moderation retained.
- **Brave Image Search:** existing `BRAVE_SEARCH_API_KEY` and `HUDHUD_BRAVE_IMAGES=on` opt-in. Strict SafeSearch. Up to 60 candidates; continues alongside Serper and the other fallbacks.
- **Openverse:** keyless public, CC-licensed media; searches only public topics. Requires a commercially reusable license, image link and attribution metadata.
- **Wikimedia Commons:** existing keyless, commercially reusable licensed-media fallback. Honors license, artist and Commons file URL.
- **Pexels:** adapter is ready; activates only after `PEXELS_API_KEY` is installed as a **sensitive server-only Vercel environment variable** for production and preview. Obtain the key under your own Pexels API account, and review its API/photo terms before activating.
- **Unsplash:** adapter is ready; activates only after `UNSPLASH_ACCESS_KEY` is installed server-side as a sensitive Vercel environment variable. Observe Unsplash hotlinking, photographer credit and API rate-limit policies.
- **Google Custom Search JSON API (legacy only):** the optional `GOOGLE_CUSTOM_SEARCH_API_KEY` + `GOOGLE_CUSTOM_SEARCH_CX` adapter is disabled unless an *already active* customer supplies both. **Google closed this service to new customers and plans to end it January 1, 2027; this adapter stops calling it on that date.** Do not sign up for this API as a new user.

Only short public search subjects, not speech audio or personal profile data, leave the app. Rate-limited through the existing shared `claimSearchQuota` check before calling the route; warm-instance results/inflight work are cached. Each provider has its own timeout, and one provider failure does not prevent the others from returning sourced results.

## Search behavior

1. Use the shared cached public-topic pipeline for Act First, Home, presentations, and image search. With a key and quota, request Serper in parallel with existing sources. For ordinary public topics, prioritize up to two strictly caption-ranked Serper candidates in the existing moderation/verification batch, without enlarging it. Official, curated, community and named-source priorities remain intact. The case-sensitive Google thumbnail token identifies a distinct asset across CDN variants; only size/tracking parameters are ignored. Logs distinguish returned Google candidates from retrieved candidates.
2. Keep Brave, Openverse, Commons, Pexels, Unsplash and existing official artwork paths available independently; no extra retry when Serper fails.
3. Licensed discovery and relevant source candidates remain available when Google thumbnails are too small, unavailable, unsafe, or mismatched.
4. Do not claim a Google result was displayed unless its actual reviewed asset is in the response.
5. Interleave provider candidates and apply **the existing HudHud source/subject, product-model, animal, named-person and place guards** to the combined list. No inaccurate photo is substituted to fake success.

Photo source, page link, creator, and license metadata are returned so the existing frontend can credit sources and link back. Results are bounded at 15 verified captions per public topic; scene-specific source checks can further reject them. **Zero images remains possible** for very niche or precise subjects, expired sources, failed upstream services, or insufficient quotas. That is preferable to falsely showing an unrelated photo. Do not market any system as guaranteed to retrieve a photograph for every query.

## How to activate keys

Set each approved provider's key as a **server-only sensitive** environment variable in the Vercel project, without using a `NEXT_PUBLIC_` prefix; configure production and preview scopes. Trigger a new deployment so the keys are available to serverless functions. No change to user-facing Home layout or the existing pricing/auth controls is needed.

Unit regressions: `node scripts/hudhud-multi-provider-images.test.mjs`; integrated build preflight runs it before `next build`.

## Unsplash production application readiness (Dec 3, 2026)

User's Unsplash dashboard: **Your Apps → (the HudHud app) → Apply for production**. Rate limits: 50 requests/hour during demo, 1000 requests/hour if Unsplash approves.

### Required private Vercel credential

Vercel team `ElmiandCo`, 1Muslim.Live application project → **Settings → Environment Variables → Add New**.

- **Key/Name:** `UNSPLASH_ACCESS_KEY` (exact uppercase spelling).
- **Value:** **Access Key** copied from the Unsplash application's credentials. **Do not use the Secret Key**, which is unnecessary for the public photo-search and download event APIs.
- **Environment:** Production and Preview (optionally Development). Type: **Sensitive**.
- Save the variable and **redeploy** production after setting it so serverless functions receive the credential.
- Never use `NEXT_PUBLIC_`, commit credentials to GitHub, paste keys into chats, or put credentials in a client-side file.

A production application review should only be submitted once the account owner has activated the key and captured **genuine screenshots** showing one or more Unsplash API photographs in 1Muslim.Live with **linked photographer name and linked Unsplash attribution**, not mockups.

### Compliance behavior

- Images are hotlinked directly from the `urls.regular` / `urls.small` URLs returned by Unsplash; preserve image URL `ixid`.
- Real API search results must contain user full name, `user.links.html`, image page, and `links.download_location`; incomplete photo metadata is rejected, never invented.
- Photographer and Unsplash links visibly say **Photo by [full name] on Unsplash** and carry `utm_source=1muslim_live&utm_medium=referral`. Linked credits appear on Search Home, HudHud movie/photos and independent image-search results.
- Ordinary photo views count via the original Unsplash CDN; **do not report a download for merely showing, autoplaying or swiping past a photo**.
- **Explicit selection** of a source-backed Unsplash photo as the main image in HudHud's presentation or gallery sends a bounded, asynchronous POST to our `/api/hudhud/unsplash-photo-use` server route. This route validates an exact `https://api.unsplash.com/photos/{id}/download?ixid=...` location, checks global/visitor quota and sends an authenticated event to the exact server endpoint. It never returns image bytes, follows redirects, or exposes API credentials.
- Rate limits and source quality are still enforced. No guarantee is made that every possible topic yields a matching photo.

### Before you click Apply for Production

1. Save `UNSPLASH_ACCESS_KEY` on Vercel, redeploy and verify a live Unsplash API photo with its creator's real profile link.
2. Take an **actual screenshot** from 1Muslim.Live showing that full attribution, plus another from the image picker if available.
3. Test explicitly selecting that photo, checking the download endpoint's successful event in server logs (no private values logged).
4. Upload the authentic screenshots via the Unsplash page's **Browse** control; review its guidelines and select all truthful checklist items.
5. Apply for production from your own Unsplash account. We cannot click Apply or assert production approval without that owner's action.

