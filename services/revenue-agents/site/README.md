# Standalone buying-guide site

Unpublished static hub for the independent revenue agents. Separate from 1Muslim.Live and 1Shop. Do not deploy from this draft.

## Build locally

From the repository root, using Node 22:

```sh
node services/revenue-agents/site/build.mjs
```

The build writes HTML, CSS, local images, sitemap and a manifest to `services/revenue-agents/site/dist/`. That folder is generated and is not committed. The same build also copies that static output to `services/revenue-agents/site/public/`, which is the folder published on Grok Build. The 1Muslim app is not part of that publish. Source photographs live in `site/images/` as responsive WebP files. Photographer, source URL and license for each photograph are recorded in `site/credits.json` and shown on the about page.

Open the built site through a local static server if you want clean paths, for example:

```sh
python3 -m http.server 4173 --directory services/revenue-agents/site/public
```

Then visit `http://127.0.0.1:4173/`. This is a local preview only.

## Sources reused

- Content-role drafts from `pilot.mjs`
- Original guides in `campaign-prayer-essentials.md` and `campaign-modest-apparel-home.md`
- Storefront campaigns from `storefront-campaigns.mjs`
- Collections and Amazon category links from `affiliate-links.mjs` with tag `1muslimshop-20`

No product ASINs, prices, ratings or reviews are invented.

## Pre-publish checklist

Do not publish until every item is done:

1. Owner approval of the site copy, design and each outbound link.
2. Amazon Associates registration of the exact public site URL.
3. Domain choice and DNS under owner control.
4. Static host choice that does not depend on the 1Muslim app.
5. Confirm the live pages still show “As an Amazon Associate, we earn from qualifying purchases.” near links and on every page.
6. Confirm there are still no tracking scripts, cookies or wired newsletter forms unless separately approved.
7. Confirm Pinterest, X, Instagram, shorts and newsletter drafts still point at the approved site paths and remain unpublished until owner approval.
8. Keep paid providers, ads and automated posting off.
9. Confirm every page still uses a local Open Graph image, and that the about-page credits still match `site/credits.json`.
