# Muslim Shop

Independent static shopping site for the revenue-agents pilot. Separate from 1Muslim.Live and 1Shop. The published app is `muslim-shop` at `https://muslim-shop.apps.grok.bot`.

## Build locally

From the repository root, using Node 22:

```sh
node services/revenue-agents/site/build.mjs
```

The build writes HTML, CSS, local scripts, local images, sitemap and a manifest to `services/revenue-agents/site/dist/`. That folder is generated and is not committed. The same build also copies that static output to `services/revenue-agents/site/public/`, which is the folder published on Grok Build. The 1Muslim app is not part of that publish. Source photographs live in `site/images/` as responsive WebP and AVIF files at 640, 1080 and 1600 pixels, with a small blur placeholder for each photograph. Photographer, source URL and license for each photograph are recorded in `site/credits.json` and shown on the about page.

Open the built site through a local static server:

```sh
python3 -m http.server 4173 --directory services/revenue-agents/site/public
```

Then visit `http://127.0.0.1:4173/`.

## What the site shows

Shopping picks are curated Amazon search intents, not verified product listings. There is no approved Amazon product API, so the site does not show Amazon product photos, prices, ratings or reviews. Each pick has a licensed lifestyle photograph, a short description, merchant Amazon, and a Shop on Amazon link tagged `1muslimshop-20`.

Favorites and the shopping list stay in the browser’s `localStorage`. The shopping list is not a checkout.

Analytics hooks exist in `analytics.mjs` and stay disabled. This static publish cannot store first-party counts. Enabling aggregate stats would need a server process, durable storage, and an owner-only stats view. Clicks are not sales.

## Sources reused

- Content-role drafts from `pilot.mjs`
- Original guides in `campaign-prayer-essentials.md` and `campaign-modest-apparel-home.md`
- Storefront campaigns from `storefront-campaigns.mjs`
- Collections and Amazon category links from `affiliate-links.mjs` with tag `1muslimshop-20`

## Pre-publish checklist

1. Confirm every page still shows “As an Amazon Associate, we earn from qualifying purchases.” near shop buttons and on every page.
2. Confirm every Amazon link carries tag `1muslimshop-20` and `rel="sponsored nofollow noopener"`.
3. Confirm there are still no third-party tracking scripts, cookies or paid services.
4. Confirm every photograph is local, credited, and has alt text and dimensions.
5. Confirm favorites and the shopping list still stay in `localStorage` only.
6. Keep paid providers, ads and automated posting off.
