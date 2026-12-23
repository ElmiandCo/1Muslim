import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {canonicalCountry} from "../lib/member-region-country.ts";

test("country aliases and codes resolve consistently for map and previews", () => {
  for (const [value, expected] of [["US", "United States"], ["U.S.", "United States"], ["GB", "United Kingdom"], ["TR", "Türkiye"], ["Turkey", "Türkiye"], ["CI", "Côte d’Ivoire"], ["Ivory Coast", "Côte d’Ivoire"], ["", ""]]) {
    assert.equal(canonicalCountry(value), expected);
  }
});

test("public aggregates never read or return profile state", async () => {
  const source = await readFile(new URL("../app/api/member-regions/route.ts", import.meta.url), "utf8");
  assert.match(source, /\.not\("consented_at","is",null\)/);
  assert.match(source, /\.select\("id,country"\)/);
  assert.match(source, /states:\[\]/);
  assert.doesNotMatch(source, /row\.state/);
});

test("country previews require sign-in and both consents and hide private IDs", async () => {
  const source = await readFile(new URL("../app/api/member-regions/people/route.ts", import.meta.url), "utf8");
  assert.match(source, /if\(!user\).*status:401/);
  assert.match(source, /\.eq\("directory_visible",true\)\.not\("consented_at","is",null\)/);
  assert.match(source, /username:profile\.hide_1muslim_id\?null:profile\.username/);
  assert.match(source, /offset<5000&&found\.length<8/);
});

test("region selection closes the unconsented directory and member traversal", async () => {
  const source = await readFile(new URL("../app/profile/page.tsx", import.meta.url), "utf8");
  assert.match(source, /selectedRegion\|\|selectedState\?<p role="status">/);
  // The visitor redesign removes cross-member next/previous traversal entirely.
  // Preserve the privacy guarantee rather than requiring the retired index variable.
  assert.doesNotMatch(source, /const selectedIndex=|const moveMember=|aria-label="(?:Previous|Next) member"/);
  assert.match(source, /onVisitorClose=\{closeMember\}/);
  assert.match(source, /memberProfile\?\.id===selected\?<ProfileOrbitStudio/);
  const map = await readFile(new URL("../app/components/RegionDiscovery.tsx", import.meta.url), "utf8");
  assert.match(map, /fetch\("\/api\/member-regions\/people\?country="\+encodeURIComponent\(name\)/);
  assert.match(map, /onOpenMember\(person\.id\)/);
  assert.match(source, /!selectedRegion&&!selectedState&&!memberLoading&&members\.length>0/);
});

test("member directory data is scoped to the current viewer, selected subject and loaded response", async () => {
  const source = await readFile(new URL("../app/profile/page.tsx", import.meta.url), "utf8");
  assert.match(source, /directoryKey=profile\.id\+":"\+memberFilter/);
  assert.match(source, /\.eq\(sourceColumn,subjectId\)/);
  assert.match(source, /regionRailMembers=useMemo\(\(\)=>directoryLoadedKey!==directoryKey\?\[\]/);
  assert.match(source, /memberProfile\?\.id===selected\?/);
  assert.match(source, /canonicalUsState\(m\.state\)\.toLowerCase\(\)===selectedState\.toLowerCase\(\)/);
});
