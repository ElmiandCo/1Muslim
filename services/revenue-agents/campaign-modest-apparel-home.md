# December 22 — Home Shop-first / modest apparel conversion handoff (review only)

Owner request: #2252 comment 7938245332. Existing 1Shop and Home owners retain all runtime/UI files. This document is original editorial work and synthetic acceptance cases; no new catalog, agent, product links, provider calls, external spend, or published content.

## Scout: first commercial test
Editorial priority, not measured demand or actual listing ranking:
1. A blue niqab matching the requested color: compare listed measurements, coverage, fabric, fastening, care, return options and the exact selected variant. Blue and navy are not interchangeable unless the customer agrees.
2. An everyday abaya: compare garment length, size measurements, opacity, closures, fabric and care. Distinguish the abaya from matching accessories.
3. An everyday hijab: compare fabric, dimensions, opacity, edging, washing and intended use; do not claim a fabric is breathable or opaque based only on a title.
No real candidate SKU, stock, price, seller, quality rating, affiliate eligibility or commission has been verified. Never call a product best-selling, halal-certified, discounted, or recommended by customers without evidence. For food/personal care, only admit products to halal-only collections when the relevant product and certification or manufacturer evidence have been verified. Do not infer certification from religious branding.

## Content: reviewable original buyer guide
**Find modest clothing that fits your needs.** Start with the garment, color and size you actually want. For a niqab, compare listed coverage, dimensions and how it fastens. For an abaya, measure a garment you already own and compare its length with the seller's size chart. For hijabs, consider your preferred fabric, dimensions and care routine. Check the selected variant and return terms at the merchant before purchasing. Keep clothing you already own if it meets your needs.
Proposed placement: existing Home upper pane when a settled physical-item request is recognized; link to this guide in existing 1Shop modest clothing collection. Show only authorized actual matching listings after human review. No sample product card should ever look purchasable. No auto-publication.

## Actionable source review, not a tested live defect
Reviewed current main c3172066211cda8e3a19554bd6d3681de6e93d09:
- app/lib/hudhud-shopping-intent.ts: naturalProductRequest only accepts show/find/get or a supported budget case. Its filler vocabulary omits "nice"; "look for" is not a supported direct phrase. Thus the exact requests "show me a nice blue niqab", "nice blue niqab", and "I want to look for an abaya" appear to fall through, despite the owner explicitly requiring Shop. This is source inspection, not executed end-to-end tests. Keep the bounded category/modifier allowlist; do not broaden raw-text merchant queries.
- app/search/useHudHudShopResults.ts already canonicalizes intent before using /api/hudhud/shop. Reuse it rather than a second route.
- app/api/hudhud/shop/route.ts already applies quota checks and clears price/stock on stale results. Do not call the route for this review; a cold read can consume existing quota.
- app/lib/hudhud-shop-presentation.ts currently supplies editorial opinions, not verified reviews. Evidence-based labels must remain distinct from style guidance. For Amazon, never send Program Content or Special Links into an AI model or prompt; render directly from authorized data in the approved display path. Audit narration for this boundary before enabling Amazon integration.

### Acceptance cases (synthetic only; owner of actual routing implements and runs)
| Settled request | Expected lane / canonical subject |
|---|---|
| nice blue niqab | Shop / blue niqab |
| Show me a nice blue niqab | Shop / blue niqab |
| HudHud, I want to look for an abaya | Shop / abaya |
| Find me a black abaya under $50 | Shop / black abaya under $50; verified USD variant strictly below $50 |
| Show me pictures of blue niqabs | Image / no merchant query |
| Explain what a niqab is | Learning / no merchant query |
| Read the Qur'an | Canonical reader / no merchant query |
| Show me photos of Jerusalem | Image / no merchant query |
| No authorized matches | Truthful empty state, no generated substitute listings |
| Request superseded before result | Discard late response; do not replace newer pane or interrupt unrelated audio |
| Unknown/stale variant price or stock | Omit unsupported claims; no budget-fit badge |
| Missing affiliate verification | No paid link or invented listing |

Only fixed permitted modifiers and bounded budget may leave the device; no names, addresses, personal details, or raw speech. For explicit purchase intent use one existing request path after intent settles; no extra provider calls for swiping, bouncing or opening details. Retain vertical scroll and existing voice/lower pane. Test touch/keyboard swipe, focus, back/dismiss, reduced motion and no duplicate navigation. Show white details with merchant, variant, supported price/availability, verification time and visible paid-link disclosure. CTA: "View at merchant" only after verification. No ordering on the customer's behalf, no generated store endorsement.

## Authorized source and price gates
Amazon Associates rules require permitted pricing/availability display (Amazon-served display or authorized Creators/PA API, with applicable license requirements and timestamps/disclaimer); merely observing a price on a merchant page or generating a SiteStripe link does not authorize copying an Amazon price into our card. If permitted pricing is unavailable omit it, and let merchant confirm at checkout. SiteStripe links must be human-verified on an approved site with existing tracking ID 1muslimshop-20; no scraping, links in this document, automated clicks, fake purchases, unverified ratings, or price comparison claims. Near a verified paid link show clear "Paid link" disclosure; site statement: “As an Amazon Associate, we earn from qualifying purchases.” No links published without owner review. Sources checked Dec 22: https://affiliate-program.amazon.com/help/operating/policies and https://affiliate-program.amazon.com/help/node/topic/GHQNZAU6669EZS98 .

## Analyst: measure real shopping intent, not clicks alone
Proposed aggregate campaign key: modest-apparel-home (first-party nonpersonal label only, not an Amazon tracking ID). Record eligible settled Shop request, valid result impression, card detail open, and deliberate merchant exit separately using existing aggregate analytics owner #2121; no raw queries, URLs, personal IDs or automatic click beacons on affiliate links. Exclude QA/test traffic from business reporting; verify using mock destinations only. Use approved tracking IDs through Associates tools; current shared ID cannot attribute shipped earnings to this placement. Reconcile non-overlapping report periods, ordered vs shipped items, adjustments/refunds, realized net commissions and actual pilot costs. Unknown attribution remains unknown; no conversion claims from two historical clicks. Owner baseline Dec 20, refreshed Dec 21: 2 clicks, zero orders/shipped items, $0 earnings. No new authorized report accessed. First milestones: qualifying order, realized commission, recover actual expenses, positive net profit.

## Activation gate
Rechecked elmi-inc project listing Dec 22: only 1muslim, hudhud_hqo and elmi-inc-app-systems, no independent pilot project. Existing 403 project-create blocker persists; no repeated create attempt. Vercel official budget docs still describe soft caps with a crossing request allowed, even for cumulative periods: https://vercel.com/docs/ai-gateway/observability-and-spend/budgets . Owner-authorized December 26 budget is $5 TOTAL combined, nonrenewing, for five roles ($1 initial each; sharing allowed). The separate $5 for 1Muslim development is excluded and never transferable. Historical $4 / $10 / $8 figures are superseded and are not production enforcement. No paid execution until dedicated credential, true provider cap, durable atomic pre-call reservation, verified price bounds and release tests. Keep the current seven-day experiment and existing PR; no new branch, ads, shared budget changes or public routes.
