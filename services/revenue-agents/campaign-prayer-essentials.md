# Dec 21 — Prayer essentials / first qualifying order experiment (review only)

## Scout — proposed priority, not observed demand or verified product ranking
1. Everyday prayer mat: prioritize easy cleaning, adequate dimensions and non-slip suitability for intended flooring.
2. Foldable travel mat: prioritize packed size, weight and ease of unfolding/cleaning.
3. Prayer clothing: prioritize measured sizing, coverage, opacity, fabric and care instructions.

No SKU, price, commission rate, product imagery, halal certification, stock, merchant claims or links verified. These are editorial category hypotheses; do not imply observed conversion or guaranteed commissions.

## Content — search-intent copy for the existing 1Shop owner
Title: Choose a prayer mat that fits your everyday routine.
Description: Start with the surface you already use, available space, cleaning needs and how often you travel. Compare the listed length and width to the space you need. For hard flooring, look for a stable backing suited to that surface; for travel, compare folded dimensions and whether it dries easily after cleaning. A thicker option may feel more comfortable, but thickness alone does not establish stability or suitability. You do not need to replace a mat that already meets your needs.
Placement proposal: existing prayer essentials category, one guide with three human-reviewed candidate cards only after the authorized verification step. No public page or 1Shop file changes in this PR.
CTA after approval and verification only: View product (paid link).
Human reviewer must confirm approved site/app eligibility, seller/product authenticity, product details from authorized sources, actual tracking ID 1muslimshop-20 via SiteStripe, and near-link disclosure plus site statement “As an Amazon Associate I earn from qualifying purchases.” Never send Amazon Program Content or Special Links to an AI provider.
Official references: https://affiliate-program.amazon.com/help/operating/agreement ; https://affiliate-program.amazon.com/help/node/topic/GHQNZAU6669EZS98 ; https://affiliate-program.amazon.com/help/node/topic/GJMMT7G4C8K4Y3AY .

## Analyst — reviewable funnel
Use first-party aggregate events on approved site only, coordinated with existing Shop owner: guide impression, candidate-card view, intentional outbound click (no redirect rewriting, no automated clicks; no personal ID or affiliate URL sent to model). Use approved tracking IDs only; current tracking ID is shared, so section-level Amazon order attribution is unavailable. Separate QA traffic, do not follow affiliate links during tests.
Use authorized report periods, deduplicate overlapping month/day totals, distinguish ordered items, shipped items, refunds/adjustments and realized commissions. Owner baseline Dec 20: 2 clicks, 0 ordered/shipped items, $0 reported earnings; origin unknown. No new report read this run. Net = realized commissions minus actual pilot expenses, not reserved maximum. Milestones: first qualifying order, first earned commission, then recover actual costs. No spend/traffic target justified by this sample. No public content, messages, ads or product links created.

## Reservation prototype and activation gate
Node 22.16+ offline single-machine SQLite reference: node --test services/revenue-agents/reservation.test.mjs . Atomic BEGIN IMMEDIATE, unique request ID, irreversible reservation, $4 maximum reserved across the lifetime; $1 headroom is a proposed conservative engineering choice, not a guarantee about price. Reservations are not actual spend. Tests use scratch files and child processes, no external network. Not a production credential, provider price bound, hardened persistent storage, migration, or deployed enforcement. Vercel ephemeral file storage is unsuitable. Do not run paid code; no paid adapter exists. Future dedicated persistent store must prevent reset/replacement, prove verified pricing/max input/output and reservation-to-call binding, restrict credentials and disable retries/fallback; require independent provider hard cap. Vercel documentation explicitly describes gateway budgets as soft caps, with a request that crosses the limit still completing (https://vercel.com/docs/ai-gateway/observability-and-spend/budgets). Nonrenewing gateway limit alone therefore does not meet the owner’s strict hard-cap gate. No shared project or budgets changed. Dedicated project, appropriate credentials, provider-side hard cap and production review still missing.
