# Independent Revenue Agents pilot — #2217

Separate from all 1Muslim runtime routes. Run locally using Node 22:
```sh
node --test services/revenue-agents/pilot.test.mjs
node services/revenue-agents/run.mjs
```

The Scout, Content and Analyst are offline workflow roles, not autonomous paid AI agents yet. They generate review-only category plans and original editorial drafts and calculate financial results from authorized aggregate figures. No Amazon catalog data, links, or customer records go to an AI provider. No publication, automated clicks, paid advertising, purchases, inventory or order actions.

Owner-authorized total experiment budget: $5, non-renewing. The displayed budget is a specification, not an enforced provider cap. Paid mode is deliberately absent. An isolated Vercel project creation was denied (403). Before activation: create a separately authorized project/credential, verify its own spend cap and provider pricing, and enforce durable atomic pre-request reservations with headroom, no automatic retries, and fail-closed handling of uncertain cost. Never change the existing 1Muslim budget. A provider-side budget alone may not prevent in-flight overshoot. No spending until those controls have been tested. No live Amazon API until eligible and authorized.

Coordinate with #2163, which already owns the 1Shop collections. Verify each candidate and approved site, and use official Associates link tools. Keep original commentary and the required site and link-level disclosure. The owner reviews before any publication. No claimed earnings without actual authorized reports.

Sources: https://affiliate-program.amazon.com/help/operating/agreement ; https://affiliate-program.amazon.com/help/operating/policies ; https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction ; https://vercel.com/docs/ai-gateway/observability-and-spend/budgets .
