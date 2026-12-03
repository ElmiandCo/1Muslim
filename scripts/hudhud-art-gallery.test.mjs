import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudGalleryConcepts,hudHudDailyArt,hudHudVerseUrl} from "../app/lib/hudhud-gallery.ts";

test("curated references remain stable and never include generated scripture",()=>{
  assert.equal(hudHudGalleryConcepts.length,6);
  assert.deepEqual(hudHudGalleryConcepts.map(c=>c.reference),["24:35","30:48","55:19–20","93:1","92:1","6:99"]);
  for(const concept of hudHudGalleryConcepts){
    assert.match(concept.explanation,/.+/);
    assert.match(hudHudVerseUrl(concept),/^https:\/\/quran\.com\/\d+\/\d+$/);
    assert.ok(!("arabic" in concept)&&!("translation" in concept));
  }
});
test("daily original art is stable within a UTC day, changes on the next UTC day",()=>{
  const a=hudHudDailyArt(new Date("2026-11-28T01:02:03.000Z"));
  const same=hudHudDailyArt(new Date("2026-11-28T23:59:59.999Z"));
  const next=hudHudDailyArt(new Date("2026-11-29T00:00:00.000Z"));
  assert.deepEqual(a,same);
  assert.notEqual(a.seed,next.seed);
  assert.notEqual(a.id,next.id);
  assert.equal(a.date,"2026-11-28");
  assert.equal(next.date,"2026-11-29");
});
test("gallery has no auto-publication side effects and keeps review disclaimer",()=>{
  const page=readFileSync(new URL("../app/hudhud/gallery/page.tsx",import.meta.url),"utf8");
  const art=readFileSync(new URL("../app/hudhud/gallery/HudHudArtwork.tsx",import.meta.url),"utf8");
  assert.match(page,/Public posting requires editorial review/);
  assert.match(page,/Qur'an translation/);
  assert.doesNotMatch(page,/\/api\/community-posts|\/api\/posts|INSERT\b|createPost\(/);
  assert.match(art,/Original procedural SVG/);
  assert.doesNotMatch(art,/dangerouslySetInnerHTML|fetch\(|<image\\b|<foreignObject\\b/);
});
