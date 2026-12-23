import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { shouldPromptForLocation } from "../lib/location-onboarding.ts";

test("only members without a saved decision see the automatic location prompt", () => {
  assert.equal(shouldPromptForLocation(null), true);
  assert.equal(shouldPromptForLocation({ decision: "declined" }), false);
  assert.equal(shouldPromptForLocation({ decision: "accepted" }), false);
});

test("a permitted location is saved before acceptance is recorded", async () => {
  const { acceptLocation } = await import("../lib/location-onboarding.ts");
  const calls = [];
  const place = { city: "London", state: "England", country: "United Kingdom" };
  assert.equal(await acceptLocation({
    locate: async () => { calls.push("locate"); return place; },
    isCurrent: () => true,
    savePlace: async value => { assert.deepEqual(value, place); calls.push("save"); },
    recordAccepted: async () => { calls.push("accepted"); }
  }), true);
  assert.deepEqual(calls, ["locate", "save", "accepted"]);
});

test("denial or failed profile save never records acceptance", async () => {
  const { acceptLocation } = await import("../lib/location-onboarding.ts");
  for (const failAt of ["locate", "save"]) {
    let recorded = false;
    await assert.rejects(acceptLocation({
      locate: async () => { if (failAt === "locate") throw new Error("denied"); return { city: "", state: "Region", country: "Country" }; },
      isCurrent: () => true,
      savePlace: async () => { if (failAt === "save") throw new Error("save failed"); },
      recordAccepted: async () => { recorded = true; }
    }));
    assert.equal(recorded, false);
  }
});

test("a cancelled request or account change does not save or accept", async () => {
  const { acceptLocation } = await import("../lib/location-onboarding.ts");
  let current = false;
  let writes = 0;
  const steps = {
    locate: async () => ({ city: "", state: "Region", country: "Country" }),
    isCurrent: () => current,
    savePlace: async () => { writes++; current = false; },
    recordAccepted: async () => { writes++; }
  };
  assert.equal(await acceptLocation(steps), false);
  assert.equal(writes, 0);
  current = true;
  assert.equal(await acceptLocation(steps), false);
  assert.equal(writes, 1);
});

test("an unsuccessful acceptance write is reported to the caller", async () => {
  const { acceptLocation } = await import("../lib/location-onboarding.ts");
  await assert.rejects(acceptLocation({
    locate: async () => ({ city: "", state: "Region", country: "Country" }),
    isCurrent: () => true,
    savePlace: async () => {},
    recordAccepted: async () => { throw new Error("decision write failed"); }
  }), /decision write failed/);
});

test("official location invitation stays optional and adapts to night",()=>{
 const s=readFileSync(new URL("../app/components/LocationOnboarding.tsx",import.meta.url),"utf8");
 assert.ok(s.includes("locationConsentBrand"));assert.ok(s.includes("locationConsentOptional"));assert.ok(s.includes('data-one-chrome="night"'));assert.ok(s.includes("Precise coordinates are not saved to your profile."));assert.ok(s.includes("Not now"));assert.ok(s.includes("min-height:44px"));
});

test("delayed location invitation rechecks account, eligibility and route at reveal", () => {
  const source = readFileSync(new URL("../app/components/LocationOnboarding.tsx", import.meta.url), "utf8");
  // Execute the actual deferred callback using only synthetic state; no permission or network call.
  const match = source.match(/promptTimer = window\.setTimeout\(\(\) => \{([\s\S]*?)\}, 9000\);/);
  assert.ok(match, "expected actual invitation callback");
  const reveal = new Function("active", "current", "checking", "account", "id", "decided", "phaseRef", "window", "setVisible", "URLSearchParams", "promptTimer", match[1]);
  const cases = [
    ["current eligible", true, 7, "A", false, "idle", "/search", "", true],
    ["sign-out", true, 8, null, false, "idle", "/search", "", false],
    ["account switch", true, 8, "B", false, "idle", "/search", "", false],
    ["newer check", true, 8, "A", false, "idle", "/search", "", false],
    ["already decided", true, 7, "A", true, "idle", "/search", "", false],
    ["locating", true, 7, "A", false, "locating", "/search", "", false],
    ["onboarding", true, 7, "A", false, "idle", "/onboarding", "", false],
    ["auth", true, 7, "A", false, "idle", "/search", "?auth=login", false],
    ["unmounted", false, 7, "A", false, "idle", "/search", "", false],
  ];
  for (const [label, active, check, accountId, decision, phase, pathname, search, expected] of cases) {
    let visible = false;
    reveal(active, 7, {current: check}, {current: accountId}, "A", {current: new Set(decision ? ["A"] : [])}, {current: phase}, {location: {pathname, search}}, value => { visible = value; }, URLSearchParams, 1);
    assert.equal(visible, expected, label);
  }
  assert.match(source, /const check = async \(\) => \{\s*clearPromptTimer\(\);/);
  assert.match(source, /onAuthStateChange\(\(\) => \{\s*clearPromptTimer\(\);\s*\+\+checking\.current;/);
  assert.match(source, /checking\.current\+\+; clearPromptTimer\(\); subscription\.unsubscribe\(\)/);
});
