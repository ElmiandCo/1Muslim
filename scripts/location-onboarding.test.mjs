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
  assert.match(source, /onAuthStateChange\(\(event, session\) => \{\s*clearPromptTimer\(\);\s*\+\+checking\.current;/);
  assert.match(source, /checking\.current\+\+; clearPromptTimer\(\); subscription\.unsubscribe\(\)/);
});

test("auth loss or account switch immediately revokes the previous location cue", async () => {
  const source = readFileSync(new URL("../app/components/LocationOnboarding.tsx", import.meta.url), "utf8");
  const reset = source.match(/const resetAccount = \(id: string \| null\) => \{([\s\S]*?)\n    \};/);
  const eventBody = source.match(/onAuthStateChange\(\(event, session\) => \{([\s\S]*?)\n    \}\);/);
  const checkPrefix = source.match(/const check = async \(\) => \{([\s\S]*?)\n      if \(!id \|\|/);
  assert.ok(reset && eventBody && checkPrefix, "actual auth fence callbacks");
  const make = () => {
    const account = {current:"A"}, generation = {current:1}, phaseRef = {current:"locating"}, checking = {current:7};
    const state = {visible:true, saved:true, error:"old account", phase:"locating", cleared:0, queued:0};
    const resetAccount = id => new Function("id","account","generation","phaseRef","setPhase","setVisible","setError","setSaved",reset[1])(
      id,account,generation,phaseRef,v=>state.phase=v,v=>state.visible=v,v=>state.error=v,v=>state.saved=v);
    const clearPromptTimer = () => state.cleared++;
    const fire = (event,session) => new Function("event","session","clearPromptTimer","checking","account","resetAccount","window","active","check",eventBody[1])(
      event,session,clearPromptTimer,checking,account,resetAccount,{setTimeout(){state.queued++}},true,()=>{});
    const check = (response,active=true) => new Function("clearPromptTimer","checking","db","active","resetAccount","return (async()=>{"+checkPrefix[1]+"})()")(
      clearPromptTimer,checking,{auth:{getUser:async()=>response}},active,resetAccount);
    return {account,generation,phaseRef,checking,state,fire,check};
  };
  for (const [event,session] of [["SIGNED_OUT",null],["SIGNED_IN",{user:{id:"B"}}],["INITIAL_SESSION",null]]) {
    const m=make();m.fire(event,session);
    assert.equal(m.account.current,null,event);
    assert.equal(m.generation.current,2,event);
    assert.equal(m.state.visible,false,event);
    assert.equal(m.state.saved,false,event);
    assert.equal(m.state.error,"",event);
    assert.equal(m.phaseRef.current,"idle",event);
    assert.equal(m.checking.current,8,event);
    assert.equal(m.state.cleared,1,event);
    assert.equal(m.state.queued,1,event);
  }
  const same=make();same.fire("TOKEN_REFRESHED",{user:{id:"A"}});
  assert.equal(same.account.current,"A");assert.equal(same.generation.current,1);assert.equal(same.state.visible,true);
  const lost=make();await lost.check({data:{user:null},error:new Error("no session")});
  assert.equal(lost.account.current,null);assert.equal(lost.generation.current,2);assert.equal(lost.state.visible,false);
  const current=make();await current.check({data:{user:{id:"A"}},error:null});
  assert.equal(current.generation.current,1);assert.equal(current.state.visible,true);
  const inactive=make();await inactive.check({data:{user:null},error:new Error("no session")},false);
  assert.equal(inactive.account.current,"A");assert.equal(inactive.generation.current,1);
});


test("late browser coordinates never leave a cancelled or superseded location request", async () => {
  const source = readFileSync(new URL("../app/components/LocationOnboarding.tsx", import.meta.url), "utf8");
  const match = source.match(/function locate\([\s\S]*?\n\}/);
  assert.ok(match, "actual location acquisition function");
  assert.match(source, /locate: \(\) => locate\(isCurrent\),\s*isCurrent,/);
  const executable = match[0]
    .replace("function locate(isCurrent: () => boolean): Promise<Place>", "function locate(isCurrent)")
    .replace("new Promise<GeolocationPosition>", "new Promise")
    .replace("(error: GeolocationPositionError)", "(error)")
    .replace("await response.json() as Place", "await response.json()");
  async function exercise(mode) {
    let current = mode !== "already stale", positions = 0, requests = 0, deliver;
    const navigator = { geolocation: { getCurrentPosition(ok, fail) {
      positions++;
      deliver = () => mode === "denied" ? fail({code:1}) : ok({coords:{latitude:1,longitude:2}});
    } } };
    const fetch = async (url, options) => {
      requests++;
      assert.equal(url, "/api/profile/reverse-geocode");
      assert.equal(options.method, "POST");
      return {ok:true,json:async()=>({city:"Fixture",state:"State",country:"Country"})};
    };
    const locate = new Function("navigator", "fetch", executable + "\nreturn locate;")(navigator, fetch);
    const pending = locate(() => current);
    if (mode === "cancelled while awaiting position") current = false;
    deliver?.();
    if (mode === "current") assert.deepEqual(await pending,{city:"Fixture",state:"State",country:"Country"});
    else await assert.rejects(pending, mode === "denied" ? /permission was denied/ : /cancelled/);
    assert.equal(requests, mode === "current" ? 1 : 0, mode);
    assert.equal(positions, mode === "already stale" ? 0 : 1, mode);
  }
  for (const mode of ["already stale","cancelled while awaiting position","current","denied"]) await exercise(mode);
});
