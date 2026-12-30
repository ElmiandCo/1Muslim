# Independent Revenue Agents pilot — #2217

Separate from all 1Muslim runtime routes. Run locally using Node 22:
```sh
node services/revenue-agents/run-tests.mjs
node services/revenue-agents/run.mjs
node services/revenue-agents/site/build.mjs
```

The unpublished buying-guide hub lives in `services/revenue-agents/site/`. Build instructions and the pre-publish checklist are in `site/README.md`. Generated HTML goes to `site/dist/` and is not committed. Guide and collection photographs are stored locally under `site/images/`, with credits in `site/credits.json`.

That single test command runs every `*.test.mjs` file in `services/revenue-agents`. Core tests do not import `app/` and can run from a copy of this directory alone. App-specific 1Shop landing and CSS checks remain in the suite and skip automatically when `app/` is absent. Affiliate category and product-link helpers live in `affiliate-links.mjs`. The independent site statement is “As an Amazon Associate, we earn from qualifying purchases.” A parity test compares tag and link construction with `app/lib/one-shop-amazon.ts` only when that file is present. It does not compare disclosure wording, because the main-app helper is outside this directory and still uses its own statement.

The five approved roles are Product Scout, Content, Storefront, Traffic, and Revenue Analyst. They remain offline workflow roles, not autonomous paid AI agents yet. `run.mjs` emits review-only output for all five roles: category plans, original editorial drafts, storefront campaign contracts, organic traffic plans, and aggregate analyst status. Traffic plans target the owner-chosen channels — a standalone buying-guide website separate from 1Muslim (the disclosure hub), Pinterest, YouTube/TikTok shorts, Instagram, X, and an email newsletter — and route to that standalone site. Every traffic plan stays `published:false` until the owner approves posting. No Amazon catalog data, links, or customer records go to an AI provider. No publication, automated clicks, paid advertising, purchases, inventory or order actions.

Owner-authorized December 26 total experiment budget: **$5 TOTAL combined, nonrenewing** API spend for the five roles. Initial allocation is $1 each; roles may share the remaining allowance, provided combined spend never exceeds $5. This supersedes the December 23 $10 / $8-reservable figures. A separate $5 is reserved for 1Muslim development and is excluded from this pilot; it is never transferable. No advertising, inventory or other paid services. `budget-policy.mjs` records these values. The offline SQLite reference provisions new ledgers at the $5 cap. Existing complete $8 or $4 ledgers keep their original rows and schema; each reservation enforces `min(existing cap, $5)` inside the transaction and never resets usage. A fail-closed kill switch is default ON, so paid reservations stay blocked unless config explicitly sets `killSwitchEnabled: false`. The switch is checked before every reservation. New ledger rows record the requesting role and bounded audit metadata; historical rows are preserved. These values are specifications, not a live provider cap. Paid mode remains deliberately absent. An isolated Vercel project creation was denied (403). Before activation: independently authorize the execution project and OpenAI project/API key, restrict credentials, verify provider pricing and token bounds, implement a durable production-grade atomic reservation ledger, no retries/fallback, and fail closed on uncertain cost. OpenAI project/key enforced limits reset monthly and have propagation lag; do not rely on them alone for a lifetime cap. Never change the existing 1Muslim budget, and never transfer the separate 1Muslim $5 development reserve. Do not use the reference ledger on ephemeral serverless storage or spend until all live safeguards are verified. No live Amazon API or storefront publishing until independently eligible, authorized and verified.

Coordinate with #2163, which already owns the 1Shop collections. Verify each candidate and approved site, and use official Associates link tools. Keep original commentary and the required site and link-level disclosure. The owner reviews before any publication. No claimed earnings without actual authorized reports.

Sources: https://affiliate-program.amazon.com/help/operating/agreement ; https://affiliate-program.amazon.com/help/operating/policies ; https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction ; https://vercel.com/docs/ai-gateway/observability-and-spend/budgets ; https://developers.openai.com/api/docs/guides/spend-limits .

## Private aggregate analyst CLI

Use the separately tested offline entry point rather than pasting reports into a model or committing account exports:

```sh
node services/revenue-agents/run-window.mjs < /private/authorized-aggregate.json
```

The input is a manually prepared JSON object with `start`, `end`, `snapshots`, and `cost`. Each snapshot has `kind` (orders or earnings), `trackingId` (1muslimshop-20), the identical start/end, `asOf` with a time zone, and aggregate `values`. Orders require clicks and orderedItems; earnings require shippedItems, returnedItems (null if unavailable), productRevenueCents, netCommissionCents, and bountyCents. Cost is null if unknown or an object with identical start/end, apiCents and otherCents. See aggregate-window.md. Use only explicitly authorized, comparable US aggregates; the December 20 click count and month-to-date shipped report must not be combined unless the reporting windows are confirmed identical. Keep actual reports outside the repository; stdout is private analyst output, not a public dashboard or proof of commission payout. The command refuses malformed, oversize, mixed-scope and personal-field data without echoing it, and does not call any provider. No live Amazon report connector or autonomous import is configured.
