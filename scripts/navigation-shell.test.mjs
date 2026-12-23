import "./stories-director.test.mjs";
import "./stories-production-access.test.mjs";
import "./stories-studio-redesign.test.mjs";
import "./stories-character-draft.test.mjs";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

test("the initial reveal stays open across tab and history navigation", () => {
  let pathname = "/profile";
  const effects = [];
  const root = { dataset: {} };
  const callbacks = new Map();
  let nextId = 0;
  const schedule = callback => { const id = ++nextId; callbacks.set(id, callback); return id; };
  const cancel = id => callbacks.delete(id);
  const listeners = new Map();
  const window = {
    setTimeout: schedule,
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name),
  };
  const document = { documentElement: root, body: { childNodes: [] }, querySelector: () => null };
  class MutationObserver { observe() {} disconnect() {} }
  const source = readFileSync(new URL("../app/components/AppShellLifecycle.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module, exports: module.exports, document, window, MutationObserver,
    requestAnimationFrame: schedule, cancelAnimationFrame: cancel, clearTimeout: cancel,
    require: name => name === "react" ? { useEffect: callback => effects.push(callback) } : { usePathname: () => pathname },
  });
  const render = () => { effects.length = 0; module.exports.default(); return effects[0](); };
  let cleanup = render();
  assert.equal(root.dataset.oneShellReady, "false");
  listeners.get("1muslim:profile-ready")();
  // The frame check may run before the scheduled reveal, just as in a browser.
  for (const [id, callback] of [...callbacks]) { callbacks.delete(id); callback(); }
  assert.equal(root.dataset.oneShellReady, "true");
  for (const next of ["/posts", "/", "/search", "/profile", "/posts"]) {
    cleanup?.();
    pathname = next;
    cleanup = render();
    assert.equal(root.dataset.oneShellReady, "true");
    assert.equal(root.dataset.oneRoute, next === "/" || next === "/search" ? "search" : "app");
  }
  assert.equal(existsSync(new URL("../app/loading.tsx", import.meta.url)), false);
  const nav = readFileSync(new URL("../app/components/GlobalNavigation.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(nav, /dataset\.oneShellReady\s*=/);
});

test("Qur'an Library and Studio do not render the social bottom navigation",()=>{
  const nav=readFileSync(new URL("../app/components/GlobalNavigation.tsx",import.meta.url),"utf8");
  const magazine=readFileSync(new URL("../app/quran-library/quran-magazine.css",import.meta.url),"utf8");
  assert.match(nav,/if\(pathname\?\.startsWith\("\/deepwatch"\)\|\|pathname\?\.startsWith\("\/quran"\)\|\|pathname\?\.startsWith\("\/elm-tent\/quran"\)\)return null/);
  assert.match(magazine,/body:has\(\.qm-page\)\{padding-bottom:env\(safe-area-inset-bottom,0px\)!important\}/);
  // Ordinary routes keep using the global dock.
  assert.match(nav,/return <>\s*<header className=\{"oneGlobalNav"/);
});

// Keep all 1News launchers and editorial surfaces on one local owner-approved mark.
test("1News uses a single white vector mark across existing app and editorial routes",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const mark=read("public/assets/1news-logo.svg"),component=read("app/components/NewsLogo.tsx");
 assert.match(mark,/<svg[^>]*viewBox="0 0 1100 425"/);
 assert.match(mark,/<rect width="1100" height="425" fill="#fff"\/>/);
 assert.doesNotMatch(mark,/<script|<image|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i);
 assert.ok(component.includes('"/assets/1news-logo.svg"'));
 assert.ok(component.includes('objectFit:"contain"'));
 assert.ok(component.includes('alt={decorative?"":"1News"}'));
 for(const path of ["app/components/HomeAppIcon.tsx","app/components/HudHudElasticOrbits.tsx","app/components/HudHudChatWindow.tsx","app/components/ProfileQiblaCarousel.tsx","app/profile/page.tsx","app/qibla/newsroom/Newsroom.tsx","app/qibla/newsroom/[id]/LaunchArticle.tsx","app/qibla/newsroom/[id]/page.tsx","app/qibla/newsroom/about/page.tsx","app/qibla/newsroom/apply/page.tsx","app/qibla/newsletters/page.tsx","app/qibla/page.tsx","app/qibla/studio/page.tsx","app/qibla/command/page.tsx"])assert.ok(read(path).includes("<NewsLogo "),path);
 assert.ok(read("app/components/HomeAppIcon.tsx").includes('case "Qibla":return'));
 assert.ok(read("app/profile/page.tsx").includes('label:"News",href:"/qibla/newsroom"'));
 assert.ok(read("app/components/HomePullDownGallery.tsx").includes('href="/qibla/newsroom"'));
 assert.ok(read("app/qibla/newsroom/Newsroom.tsx").includes('href="/qibla/newsroom"'));
 assert.ok(read("app/qibla/command/command.module.css").includes("object-fit:contain!important"));
});

test("spoken One Muslim arrival fits both canonical marks and exposes real destinations",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const arrival=read("app/search/HudHudArrival.tsx"),brands=read("app/search/HudHudArrivalBrands.tsx");
 const styles=read("app/search/hudhud-arrival.css"),shop=read("app/components/OneShopLogo.tsx");
 const boundary=read("app/search/HomeIntroBoundary.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx");
 assert.ok(arrival.includes("onShop={dismissBrand}")&&arrival.includes("onNews={dismissBrand}"));
 assert.ok(arrival.includes('const dismissBrand=()=>{stop?.();setHeld("")}'));
 assert.ok(arrival.includes('key={held} ref={label}')&&arrival.includes('setHeld(""),motion?1350:0'));
 assert.ok(arrival.includes('aria-hidden={held!=="1Muslim"||undefined}'));
 assert.ok(brands.includes('data-arrival-brands="1Shop 1News"'));
 assert.ok(brands.includes('<Link href="/shop" prefetch={false} data-brand="shop"')&&brands.includes('<Link href="/qibla/newsroom"'));
 assert.ok(brands.includes('onShop()')&&brands.includes('onNews()'));
 assert.ok(brands.includes('<OneShopLogo size={150} decorative/>')&&brands.includes('<NewsLogo size={150} decorative/>'));
 assert.doesNotMatch(brands,/setTimeout|setInterval|useEffect|navigator\./);
 assert.ok(shop.includes('"/assets/1shop-logo.png"')&&shop.includes('objectFit:"contain"'));
 assert.ok(styles.includes("object-fit:contain!important")&&styles.includes("position:absolute!important;inset:0!important"));
 assert.ok(styles.includes("min-width:44px;min-height:44px")&&styles.includes("pointer-events:auto"));
 assert.ok(styles.includes("@keyframes hhArrivalBrandsIn")&&styles.includes(".hhArrivalWord.hhArrivalCoBrand,.hhArrivalBrands{animation:none}"));
 assert.ok(boundary.includes("open:setLaunch")&&stack.includes('entryLaunch.topic==="shop"')&&stack.includes("<HudHudShopHome")&&stack.includes("stop={stopWelcome}"));
 for(const p of ["app/search/SearchGuestHudHudHome.tsx","app/search/SearchMemberHome.tsx"])
  assert.ok(read(p).includes(".hhArrivalBrands button,.hhArrivalBrands a"),p);
 assert.ok(existsSync(new URL("../app/qibla/newsroom/page.tsx",import.meta.url)));
 assert.ok(existsSync(new URL("../app/shop/page.tsx",import.meta.url)));
 for(const p of ["app/shop/page.tsx","app/search/HudHudProfileWorld.tsx","app/search/HudHudProfileDiscovery.tsx","app/search/HudHudShopHome.tsx"])assert.ok(read(p).includes("<OneShopLogo "),p);
 assert.ok(read("app/search/HudHudProfileDiscovery.tsx").includes("<NewsLogo "));
 const png=readFileSync(new URL("../public/assets/1shop-logo.png",import.meta.url));
 assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
});
