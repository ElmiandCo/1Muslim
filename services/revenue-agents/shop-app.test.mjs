import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const cssPath=fileURLToPath(new URL("../../app/search/hudhud-shopping-home.css",import.meta.url));
const hasApp=existsSync(cssPath);

test("affiliate collection focus uses a contrasting ink outline rather than its accent fill",{skip:!hasApp},()=>{
 const css=readFileSync(cssPath,"utf8");
 const rule=".shcShopHero .oneShopAmazonCard a:focus-visible{outline:3px solid var(--shop-ink);outline-offset:2px}";
 assert.ok(css.includes(rule));
 assert.ok(css.indexOf(rule)>css.indexOf(".oneShopAmazonCard a:hover"));
 assert.ok(css.includes("background:var(--shop-accent);color:var(--shop-bg)"));
});
