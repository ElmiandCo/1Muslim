# 1Shop zero-external-API campaign integration

Current source checked: main 58ac8846c0ccad75b30a443d6f2e22bb3de52678, app/lib/one-shop-amazon.ts (13 collection IDs). The three original editorial entries intentionally prioritize existing category-search links for prayer mats, Qur'an editions and hijabs, not specific Amazon listings. Priorities are editorial hypotheses, not verified demand or sales rankings.

`buildStorefrontCampaigns` is an executable, review-only content contract. The existing Shop owner can pass the canonical collection IDs and render each reviewed campaign in the existing AmazonCollections section, retaining the existing authorized link helper, site statement, nearby paid-link disclosure and category-search explanation. No Amazon feed, additional route, provider request or synthetic click is needed for this placement. Do not use the module to publish without required review. No new external links or Amazon product data are embedded.

`campaignAttribution` validates bounded nonpersonal labels only; it is NOT instrumentation or a count of clicks. Coordinate existing analytics owner #2121 and Shop owner #2252 for actual deliberate outbound event capture, test exclusion and aggregate reporting. Do not infer sales from clicks or automate traffic. Keep guest/member authorization, quota and cold-read safeguards intact. Product-specific Amazon results still require a separately authorized feed or verified official links. This module is not mounted in 1Shop and no public copy has been published.

Run: `node --test services/revenue-agents/storefront-campaigns.test.mjs`. The five pure cases were executed in a JS harness using the same test body and a simple assertion shim; actual Node/CI and integrated device acceptance remain required.
