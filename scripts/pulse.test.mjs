import test from "node:test";
import assert from "node:assert/strict";
import {PULSE_TOPICS,pulseDraftFromCommand,pulseEntityFromSearch,pulseTags,pulseBody,pulseTitle,pulseExcerpt,pulseGradient,pulseCommand,rankPulse} from "../app/lib/pulse.ts";
test("taxonomy: multi-label and fallback",()=>{assert.ok(PULSE_TOPICS.length>=20);assert.deepEqual(pulseTags("Qur’an verse about elephants and space"),["quran","animals","space"]);assert.deepEqual(pulseTags("hello"),["daily-life"]);assert.ok(pulseTags("Fiqh for women and family").includes("fiqh"));assert.equal(pulseGradient("space"),pulseGradient("space"))});
test("title stays readable to existing post clients",()=>{const p=pulseBody("Elephants","How do elephants communicate?");assert.equal(pulseTitle(p),"Elephants");assert.equal(pulseExcerpt(p),"How do elephants communicate?")});
test("explicit HudHud commands route; never publish",()=>{assert.equal(pulseCommand("HudHud, can we go to Pulse?"),"/pulse");assert.equal(pulseCommand("HudHud, can you open PuLsE?"),"/pulse");assert.equal(pulseCommand("create a new Pulse topic"),"/pulse?compose=1");assert.equal(pulseCommand("show me the latest Pulse post from Amina"),"/pulse?latest=1&author=Amina");assert.equal(pulseCommand("what is my pulse?"),null);assert.equal(pulseCommand("send a private message"),null)});
test("personalized ranking differs by explicit topic",()=>{const common={author_id:"x",author_name:"x",author_handle:"",created_at:"2026-12-13T12:00:00Z",media_url:null,media_type:null};const rows=[{...common,id:"a",body:"Elephants"},{...common,id:"b",body:"Space and stars"}];assert.equal(rankPulse(rows,["space"],[],[],Date.parse(common.created_at))[0].id,"b");assert.equal(rankPulse(rows,["animals"],[],[],Date.parse(common.created_at))[0].id,"a")});

test("private draft handoff and individual prophet aliases",()=>{assert.deepEqual(pulseDraftFromCommand("Create a new Pulse topic about elephants with an image of an elephant"),{title:"elephants",body:"",imagePrompt:"an elephant"});assert.equal(pulseDraftFromCommand("show me the latest pulse post"),null);assert.equal(pulseEntityFromSearch("Prophet Musa")?.[0],"musa");assert.equal(pulseEntityFromSearch("Moses")?.[0],"musa")});

import {interactionSourceForPath,resolveInteractionSource} from "../app/lib/social-interaction-source.ts";
test("post interaction attribution is separate from the target post type",()=>{
 for(const [path,source] of [["/pulse","pulse"],["/profile/alice","profile"],["/posts/story/abc","community"],["/community","community"],["/search","home"],["/hudhud","hudhud"],["/messages","unknown"],["/pulse-other","unknown"]])assert.equal(interactionSourceForPath(path),source);
 const req=new Request("https://1muslim.live/api/ummah-post-engagement",{headers:{referer:"https://1muslim.live/profile?private=ignored"}});
 assert.equal(resolveInteractionSource(req,undefined),"profile");
 assert.equal(resolveInteractionSource(req,"pulse"),"pulse");
 assert.equal(resolveInteractionSource(req,"unrecognized-source"),"profile");
 assert.equal(resolveInteractionSource(new Request("https://1muslim.live/api/ummah-comments",{headers:{referer:"https://other.example/pulse"}}),undefined),"unknown");
 assert.equal(resolveInteractionSource(new Request("https://1muslim.live/api/ummah-comments"),undefined),"unknown");
});

import {readFileSync} from "node:fs";
import {pulseToggleExpanded,pulseImageTeaser} from "../app/lib/pulse.ts";
test("PuLsE editorial rows toggle one expanded post and preserve the full body",()=>{
 assert.equal(pulseToggleExpanded("","a"),"a");assert.equal(pulseToggleExpanded("a","a"),"");assert.equal(pulseToggleExpanded("a","b"),"b");
 assert.equal(pulseImageTeaser("  a   short caption  "),"a short caption");
 const body="A long caption ".repeat(30);assert.ok(pulseImageTeaser(body).length<=110);assert.ok(pulseImageTeaser(body).endsWith("…"));assert.ok(body.length>110);
});
test("PuLsE route has a category rail, compact expandable rows and shared caption preview, without global chrome",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const view=read("app/pulse/PulseExperience.tsx"),style=read("app/pulse/pulse.module.css"),chrome=read("app/pulse/pulse-page-chrome.css"),page=read("app/pulse/page.tsx");
 assert.match(view,/data-pulse-page=\{embedded\?undefined:"true"\}/);assert.match(page,/data-pulse-page="true"/);
 assert.match(chrome,/body:has\(main\[data-pulse-page="true"\]\).*\.oneGlobalNav.*\.hh-chat-orb.*\.hh-orb-living-tail/);
 assert.match(view,/orderedTopics\.map\(t=>/);assert.match(view,/aria-pressed=\{topic===t\[1\]\}/);assert.match(view,/aria-expanded=\{expanded\}/);
 assert.match(view,/hidden=\{!expanded\}/);assert.match(view,/pulseToggleExpanded\(old,p\.id\)/);
 assert.match(view,/<PulseThumbnail src=\{image\}/);assert.match(view,/copy\.body&&<p/);assert.match(view,/href=\{pulseAuthorProfileHref\(p\.author_id\)\}/);assert.match(view,/<PulseImageCard src=\{preview\}/);assert.match(view,/<PulseImageCard src=\{generated\.src\}/);
 assert.match(view,/<VisibleEngagement postId=\{p\.id\}/);assert.match(view,/body:\s*JSON\.stringify\(\{pulse:/);
 assert.match(style,/\.editorialRow\{display:grid/);assert.match(style,/\.imageCaption\{[^}]*max-height:36%/);assert.match(style,/prefers-reduced-motion:reduce/);
});

test("PuLsE controls use decorative SVG paths, never emoji or Unicode icon glyphs",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const view=read("app/pulse/PulseExperience.tsx"),dict=read("app/pulse/PulseDictation.tsx"),icon=read("app/pulse/PulseIcon.tsx"),css=read("app/pulse/pulse.module.css");
 for(const source of [view,dict])assert.doesNotMatch(source,/[\p{Extended_Pictographic}↗↑↓→←‹›＋✦✓×−⌕■◉\uFE0F]/u);
 assert.match(view,/className=\{styles\.arrow\} aria-hidden="true"><PulseIcon name="arrow-up-right"\/>/);
 assert.match(view,/<PulseIcon name=\{expanded\?"minus":"chevron-down"\}\/>/);
 assert.match(dict,/<PulseIcon name=\{listening\?"stop":"mic"\}\/>/);
 assert.match(icon,/<svg[^>]*viewBox="0 0 24 24"[^>]*stroke="currentColor"[^>]*aria-hidden="true"[^>]*focusable="false"/);
 assert.match(css,/\.arrow,\.allTopics \.arrow\{[^}]*background:none/);
});


test("Home PuLsE topics reuse artwork and deep-link to real filtered feeds above Explore",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/HomePulseTopics.tsx"),rail=read("app/search/SearchFeatureRails.tsx"),view=read("app/pulse/PulseExperience.tsx");
 assert.match(home,/PULSE_TOPICS.map/);assert.match(home,/<PulseTopicArtwork topic=\{id\} homeTone/);assert.ok(home.includes('/pulse?topic=all'));assert.ok(home.includes('/pulse?topic="+id'));
 assert.ok(rail.indexOf("<HomePulseTopics onAsk={ask} combined")>=0);
 assert.ok(rail.indexOf("<HomePulseTopics onAsk={ask} combined")<rail.indexOf("<h2>Explore 1Muslim</h2>"));
 assert.ok(view.includes('validPulseTopic(topicParam)?topicParam:""'));assert.ok(view.includes('selectedTopic||topicParam==="all"'));assert.ok(view.includes('if(topic)p.set("topic",topic)'));
});
test("Publishing includes an un-discarded AI preview in the same durable upload path as manual media",()=>{
 const view=readFileSync(new URL("../app/pulse/PulseExperience.tsx",import.meta.url),"utf8");
 assert.ok(view.includes("const attachment=generated?await generatedImageFile(generated):file"));
 assert.ok(view.includes('.upload(path,attachment,{contentType:attachment.type,upsert:false})'));
 assert.ok(view.indexOf("const attachment=generated?")<view.indexOf('fetch("/api/community-posts",{method:"POST"'));
 assert.ok(view.includes('if(upload.error)throw Error("Image upload failed. Your draft is safe.")'));
 assert.ok(view.includes('setFile(f);setGenerated(null);setGeneratedFile(false)'));
});

import {homePulseDiscovery} from "../app/lib/pulse.ts";
test("Home Pulse trending ranks real recent views and does not invent trends",()=>{
 const now=Date.parse("2026-12-19T12:00:00Z");
 const row=(id,days,views)=>({id,created_at:new Date(now-days*86400000).toISOString(),view_count:views});
 const result=homePulseDiscovery([row("old",8,10000),row("fresh",0,10),row("older",3,20),row("unknown",0,null),row("zero",0,0),row("future",-1,1000)],now);
 assert.equal(result.kind,"trending");assert.deepEqual(result.posts.map(p=>p.id),["fresh","older"]);
 const fallback=homePulseDiscovery([row("old",8,100),row("unknown",1,null),row("zero",0,0)],now);
 assert.equal(fallback.kind,"recent");assert.deepEqual(fallback.posts.map(p=>p.id),["zero","unknown","old"]);
 assert.deepEqual(homePulseDiscovery([],now).posts,[]);
 assert.equal(homePulseDiscovery(Array.from({length:12},(_,i)=>row(String(i),0,i+1)),now).posts.length,6);
});
test("Home trending uses existing permission-scoped Pulse feed and links to the actual post",()=>{
 const home=readFileSync(new URL("../app/search/HomePulseTopics.tsx",import.meta.url),"utf8");
 assert.ok(home.includes("/api/community-posts?pulse=1&post_type=pulse&limit=24"));
 assert.ok(home.includes('href={"/pulse?post="+encodeURIComponent(post.id)}'));
 assert.ok(home.includes('discovery.kind==="trending"?"Trending on PuLsE":"Recent on PuLsE"'));
 assert.ok(home.indexOf("<HomePulseTrending/>")>home.indexOf("</nav>"));
});

import {pulsePublicImage} from "../app/lib/pulse.ts";
test("Profile Pulse uses actual HTTPS image attachments, including images following video; rejects unsafe URLs",()=>{
 const image="https://example.com/storage/v1/object/public/community-media/a.png";
 assert.equal(pulsePublicImage({media_url:image,media_type:"image/png"}),image);
 assert.equal(pulsePublicImage({media_url:"https://example.com/movie.mp4",media_type:"video/mp4",media_items:[null,{url:image,type:"image/webp"}]}),image);
 assert.equal(pulsePublicImage({media_url:"javascript:alert(1)",media_type:"image/png"}),null);
 assert.equal(pulsePublicImage({media_url:"https://user:pass@example.com/a.png",media_type:"image/png"}),null);
 assert.equal(pulsePublicImage({media_url:"http://example.com/a.png",media_type:"image/png"}),null);
 assert.equal(pulsePublicImage({}),null);
});
test("Marked Home profile PuLsE section retains auth and navigation, uses actual covers and honest trending fallback",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const view=read("app/search/HudHudProfileDiscovery.tsx"),css=read("app/search/ProfilePulseDiscovery.module.css");
 assert.ok(view.includes('data-discovery="pulse"'));
 assert.ok(view.includes("<PulseBrand/>"));
 assert.ok(view.includes('href={"/pulse?topic="+id}'));
 assert.ok(view.includes('href={"/pulse?post="+encodeURIComponent(post.id)}'));
 assert.ok(view.includes('href="/pulse?compose=1"'));
 assert.ok(view.includes('image:pulsePublicImage(row)'));
 assert.ok(view.includes('<PulseTopicArtwork topic={post.topic}/>'));
 assert.ok(view.includes('trend.kind==="trending"?"Trending posts":"Recent posts"'));
 assert.ok(view.includes('row.author_id===owner'));
 assert.ok(view.includes('user?.id!==memberId'));
 assert.ok(view.includes('controller.abort();subscription.unsubscribe()'));
 assert.ok(css.includes('.panel .creatorCopy>strong')&&css.includes('color:#fff!important'));
 assert.ok(css.includes('data-lead=true')&&css.includes('prefers-reduced-motion:reduce')&&css.includes('forced-colors:active'));
});

import {homePulseCategoryId,PULSE_TOPICS as CANONICAL_HOME_TOPICS} from "../app/lib/pulse.ts";
test("Canonical Home topics: 22 unique IDs, equivalent labels, no raw search terms",()=>{
 const ids=["all",...CANONICAL_HOME_TOPICS.map(t=>t[1])];assert.equal(ids.length,22);assert.equal(new Set(ids).size,22);
 for(const [label,id] of CANONICAL_HOME_TOPICS){assert.equal(homePulseCategoryId(label),id);assert.equal(homePulseCategoryId(id),id)}
 assert.equal(homePulseCategoryId("  Quran "), "quran");assert.equal(homePulseCategoryId("Qur'an"),"quran");assert.equal(homePulseCategoryId("ALL"),"all");assert.equal(homePulseCategoryId("my private Quran notes"),null);assert.equal(homePulseCategoryId("red chilies"),null);
});
test("Shared Home Topics exports no nested rail and all surfaces reuse one original 1PuLsE waveform",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/HomePulseTopics.tsx"),profile=read("app/search/HudHudProfileDiscovery.tsx"),experience=read("app/pulse/PulseExperience.tsx"),brand=read("app/pulse/PulseBrand.tsx");
 const cards=home.slice(home.indexOf("export function HomePulseTopicCards"),home.indexOf("export function HomePulseBrandLink"));
 assert.ok(cards.includes("PULSE_TOPICS.map"));assert.ok(cards.includes('data-pulse-topic="all"'));assert.doesNotMatch(cards,/<nav|fetch\(|<h2/);
 assert.ok(home.includes("export function HomePulseTrending"));assert.ok(home.includes("pulsePublicImage(post)"));
 const mark="M4 18h7l4-9 6 18 4-9h7";assert.ok(brand.includes(mark));assert.ok(brand.includes('aria-label="1PuLsE"'));
 for(const source of [home,profile,experience]){assert.ok(source.includes("<PulseBrand"));assert.ok(!source.includes(mark))}
});

test("Approved 1PuLsE waveform has an automatic app-theme night palette with accessible contrast",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const css=read("app/pulse/PulseBrand.module.css"),brand=read("app/pulse/PulseBrand.tsx");
 assert.ok(css.includes(":global(.smhNight) .brand"));
 assert.ok(css.includes(':global([data-night="true"]) .brand'));
 assert.ok(css.includes(':global([data-night="false"]) .brand'));
 assert.ok(css.includes("#4c359f,#7557d2 54%,#267d77"));
 assert.ok(css.includes("#493099,#6146b4 54%,#126660"));
 assert.ok(css.includes("--pulse-brand-accent:#cbb8ff"));
 assert.ok(css.includes("--pulse-brand-dot:#e2c47b"));
 assert.ok(css.includes("color:#f5f1ff!important"));
 assert.ok(css.includes("prefers-reduced-motion")||!css.includes("animation:"));
 assert.ok(css.includes("forced-colors:active"));
 assert.ok(brand.includes("M4 18h7l4-9 6 18 4-9h7"));
 for(const p of ["app/search/SearchMemberHome.tsx","app/search/SearchGuestLanding.tsx"])assert.ok(read(p).includes("smhNight"));
 for(const p of ["app/search/HudHudProfileSlide.tsx","app/pulse/PulseExperience.tsx"])assert.ok(read(p).includes('data-night={night?"true":"false"}'));
 const luminance=hex=>{const c=hex.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
 const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 for(const bg of ["#0b111b","#151928","#141419"])for(const ink of ["#f5f1ff","#cbb8ff","#e2c47b"])assert.ok(ratio(ink,bg)>=4.5);
 for(const stop of ["#493099","#6146b4","#126660"])assert.ok(ratio("#ffffff",stop)>=4.5);
});

test("Home topic taps scroll to the existing stage and preserve real category links",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/HomePulseTopics.tsx"),rail=read("app/search/SearchFeatureRails.tsx"),art=read("app/pulse/PulseTopicArtwork.tsx");
 assert.ok(home.includes('onClick={()=>onAsk("Tell me about "+label)}'));
 assert.ok(home.includes('aria-label={"Open "+label+" posts"}'));
 assert.ok(rail.includes('stage?.scrollIntoView({behavior:window.matchMedia'));
 assert.ok(rail.includes('onPhotoQuery(question)'));
 assert.ok(rail.includes('selectedImage?.complete&&selectedImage.naturalWidth>0'));
 assert.ok(rail.includes('publishHomeSourcedPhotos(question,[photo])'));
 assert.doesNotMatch(rail,/sessionStorage|HOME_GALLERY_SEARCH_KEY/);
 assert.ok(art.includes('homeTone=false'));assert.ok(art.includes('{!homeTone&&<>'));
 assert.ok(home.includes('<PulseTopicArtwork topic={topic}/>'));
});
test("1Shop before Explore has real rotating discovery collections and a working cart link",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const rail=read("app/search/SearchFeatureRails.tsx"),shop=read("app/search/HomeShopExplore.tsx"),css=read("app/search/home-shop-explore.css");
 assert.ok(rail.indexOf("<HomeShopExplore/>")<rail.indexOf('<div className="dsSectionHead"><h2>Explore 1Muslim</h2></div>'));
 assert.ok(rail.indexOf("<HomeShopExplore/>")<rail.indexOf('className="hhLaunchApps"'));
 assert.ok(shop.includes('useState<ShopHomeCategory|null>(null)'));
 assert.ok(shop.includes('useHudHudShopResults(category?"shop for "+category.query:"",category!==null)'));
 assert.ok(shop.includes('<Carousel title="Newest"'));assert.ok(shop.includes('<Carousel title="Hottest"'));
 assert.ok(shop.indexOf('<Carousel title="Newest"')<shop.indexOf('<FullStore paused={paused}/>'));
 assert.ok(shop.indexOf('<FullStore paused={paused}/>')<shop.indexOf('<Carousel title="Hottest"'));
 assert.doesNotMatch(shop,/By Price|homeShopLaneActions|Pause automatic|Previous .* items|Next .* items/);assert.ok(shop.includes('distinctProductSlides(products)'));
 assert.ok(shop.includes("homeShopProductHref(category.query,product.productUrl)"));
 assert.ok(shop.includes('<DecodedPublicPhoto key={product.image}'));
 assert.ok(shop.includes('prefetch={false} aria-label={"View "+product.title'));
 const page=read('app/shop/page.tsx'),detail=read('app/search/HudHudShopHero.tsx');
 assert.ok(page.includes('initialProductUrl={selection.productUrl}'));
 assert.ok(page.includes('selection===undefined?'));
 assert.ok(detail.includes('selected?products.find(p=>p.productUrl===selected):products[0]'));
 assert.ok(detail.includes('amazonProductAffiliateUrl(product.productUrl,product.merchant)'));
 assert.ok(shop.includes('No verified listings available'));assert.ok(!shop.includes('AMAZON_AFFILIATE_DISCLOSURE'));
 assert.ok(shop.includes('Prices and availability are shown by the retailer. Check each product’s suitability before buying.'));
 assert.ok(shop.includes('description="Curated collections"'));assert.ok(!shop.includes('not a sales ranking'));
 assert.ok(shop.includes('href="/shop/to-buy"')&&shop.includes("Save what you love")&&shop.includes("Open cart"));
 assert.doesNotMatch(shop,/localStorage|sessionStorage|gtag\(|fetch\(/);
 assert.ok(shop.includes('prefers-reduced-motion: reduce'));assert.doesNotMatch(shop,/setInterval/);assert.ok(shop.includes("new IntersectionObserver")&&shop.includes("document.hidden"));
 assert.ok(shop.includes('tabIndex={0}'));assert.ok(shop.includes('event.target!==event.currentTarget'));assert.ok(shop.includes('"ArrowLeft","ArrowRight","Home","End"'));assert.ok(shop.includes('node.scrollBy'));assert.ok(css.includes('scroll-snap-type:x proximity'));
 assert.ok(css.includes('homeShopClub'));assert.ok(css.includes('.smhNight .homeShopExplore'));
});

test("Mounted editorial Topics combines unique category cards and distinct idle/current photo actions",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const home=read("app/search/HomePulseTopics.tsx"),rail=read("app/search/SearchFeatureRails.tsx");
 const editorial=rail.slice(rail.indexOf("if(editorial)return"),rail.indexOf("  return <section ref={sectionRef} className=\"dsExploreFeatureSection\""));
 assert.match(editorial,/<HomePulseTopics onAsk=\{ask\} combined photoLead=\{editorialPhotos\.slice\(0,leadPhotoCount\)/);
 assert.match(editorial,/photoTail=\{editorialPhotos\.slice\(leadPhotoCount\)/);
 assert.doesNotMatch(editorial,/hhLaunchRelated/);
 assert.ok(home.includes('{photoLead}<HomePulseTopicCards onAsk={onAsk}/>{photoTail}'));
 assert.equal((home.match(/<HomePulseTrending\/>/g)||[]).length,1);
 assert.match(rail,/new Map\(rotatingPhotos\.map\(photo=>\[photo\.imageUrl,photo\]\)\)/);
 assert.match(rail,/leadPhotoCount=activeTopic\?editorialPhotos\.length:Math\.min\(3,editorialPhotos\.length\)/);
 assert.match(rail,/editorial\|\|photo\.topic==="Search result"\?photo\.title:photo\.topic/);
 assert.ok(editorial.indexOf("<HomePulseTopics ")<editorial.indexOf("<HomeShopExplore/>"));
 assert.ok(editorial.indexOf("<HomeShopExplore/>")<editorial.indexOf('<div className="dsSectionHead"><h2>Explore 1Muslim</h2></div>'));
 assert.ok(editorial.indexOf("<HomeShopExplore/>")<editorial.indexOf('className="hhLaunchApps"'));
 assert.equal((editorial.match(/<HomeShopExplore\/>/g)||[]).length,1);
});


test("PuLsE composer uses one compact attachment preview without a duplicate empty photo tile",()=>{
 const view=readFileSync(new URL("../app/pulse/PulseExperience.tsx",import.meta.url),"utf8"),css=readFileSync(new URL("../app/pulse/pulse.module.css",import.meta.url),"utf8");
 assert.ok(view.includes("preview&&!generated&&"));
 assert.ok(view.includes("preview||generated?styles.changePhoto:styles.attach"));
 assert.ok(view.includes("setGenerated(null);setFile(null);setGeneratedFile(false)"));
 assert.match(css,/\.compose \.imageCard\{[^}]*max-height:184px/);
 assert.match(css,/\.compose \.imageCard>img\{[^}]*object-fit:contain/);
});
test("PuLsE edit controls are author-only and PATCH preserves the post ID while refreshing topics",()=>{
 const view=readFileSync(new URL("../app/pulse/PulseExperience.tsx",import.meta.url),"utf8"),api=readFileSync(new URL("../app/api/community-posts/route.ts",import.meta.url),"utf8");
 assert.ok(view.includes('viewer===p.author_id&&p.post_type==="pulse"'));
 assert.ok(view.includes('method:"PATCH"'));
 assert.ok(view.includes("setPosts(old=>old.map(updated))"));
 const patch=api.slice(api.indexOf("export async function PATCH("),api.indexOf("export async function DELETE("));
 assert.ok(patch.includes('.eq("id",id).eq("author_id",user.id).eq("post_type","pulse")'));
 assert.ok(patch.indexOf('if(!owned||owned.post_type!=="pulse")')<patch.indexOf("await classifyPulse(request,text)"));
 assert.ok(patch.includes("pulse_tags:classification.tags"));
 assert.ok(patch.includes("pulse_text:pulseText"));
 assert.doesNotMatch(patch,/\.insert\(|\.delete\(|claim_community_post_xp/);
});

import {pulseSearchScore,pulseDiscoveryStep,pulseScrollReveal,pulseApplySavedEdit} from "../app/pulse/pulse-live-discovery.mjs";
test("Live PuLsE search recognizes interior words and normalizes apostrophes, accent marks and case",()=>{
 assert.ok(pulseSearchScore("vers",["The Universe Is Bigger Than We Can Imagine","Space"])>0);
 assert.ok(pulseSearchScore("quran",["Qur’an"])>0);
 assert.ok(pulseSearchScore("tawheed elm",["Trinity vs. Tawheed","elmi"])>0);
 assert.equal(pulseSearchScore("universe cat",["Universe","Space"]),0);
 assert.ok(pulseSearchScore("space",["Space","astronomy"])>pulseSearchScore("space",["A bigger universe","Space"]));
});
test("Live PuLsE discovery reconciles one card at a time and retains strong matches",()=>{
 let current=["a","b","c","d"];const target=["b","d"];
 let step=pulseDiscoveryStep(current,target);assert.deepEqual(step,{kind:"remove",id:"c"});current=current.filter(x=>x!==step.id);
 step=pulseDiscoveryStep(current,target);assert.deepEqual(step,{kind:"remove",id:"a"});current=current.filter(x=>x!==step.id);
 assert.deepEqual(current,["b","d"]);assert.deepEqual(pulseDiscoveryStep(current,target),{kind:"stable"});
 assert.deepEqual(pulseDiscoveryStep(current,["b","e","d"]),{kind:"add",id:"e",index:1});
 assert.deepEqual(pulseDiscoveryStep(current,["d","b"]),{kind:"stable"});
});
test("PuLsE scroll reveal accumulates direction threshold and handles overscroll",()=>{
 let s={anchor:0,revealed:true};s=pulseScrollReveal(s,5);assert.equal(s.revealed,true);
 s=pulseScrollReveal(s,40);assert.equal(s.revealed,false);
 s=pulseScrollReveal(s,36);assert.equal(s.revealed,false);
 s=pulseScrollReveal(s,29);assert.equal(s.revealed,true);
 s=pulseScrollReveal(s,-20);assert.deepEqual(s,{anchor:0,revealed:true});
});
test("Standalone PuLsE integrates live rail outside pinned header, uses existing authorized search and avoids simultaneous exits",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const view=read("app/pulse/PulseExperience.tsx"),live=read("app/pulse/PulseLiveDiscovery.tsx"),css=read("app/pulse/pulse.module.css");
 assert.ok(view.includes("<AnimatedMuslimBrand/>")&&view.includes("<PulseBrand compact/>"));
 assert.ok(view.indexOf("</header></div>")<view.indexOf("data-revealed={searchRevealed}"));
 assert.ok(view.includes("liveSearching?<PulseLiveDiscovery")&&view.includes("!liveSearching"));
 assert.ok(live.includes("pulseDiscoveryStep")&&live.includes("data-leaving={leavingNow}")&&live.includes("controller.abort()"));
 assert.ok(live.includes("/api/community-posts?")&&live.includes("/api/pulse/people?q=")&&live.includes("renderPost(chosen.post,true)"));
 assert.ok(css.includes("prefers-reduced-motion:reduce")&&css.includes("discoveryExit"));
});

 test("Discovery-only saved edits refresh selection and related/remote caches without changing media or authorship",()=>{
 const old={id:"older",body:"old",pulse_title:"Old",pulse_text:"old",pulse_tags:["space"],media_url:"photo",author_id:"owner"};
 const other={...old,id:"other"};
 const patch={id:"older",body:"new",pulse_title:"New",pulse_text:"new",pulse_tags:["technology"],media_url:"unexpected",author_id:"unexpected"};
 const result=pulseApplySavedEdit(old,patch);
 assert.equal(result.body,"new");assert.equal(result.pulse_title,"New");assert.equal(result.pulse_text,"new");assert.deepEqual(result.pulse_tags,["technology"]);assert.equal(result.media_url,"photo");assert.equal(result.author_id,"owner");assert.equal(pulseApplySavedEdit(other,patch),other);assert.equal(old.body,"old");
 const live=readFileSync(new URL("../app/pulse/PulseLiveDiscovery.tsx",import.meta.url),"utf8"),view=readFileSync(new URL("../app/pulse/PulseExperience.tsx",import.meta.url),"utf8");
 assert.ok(view.includes("setSavedEdit({viewer,post:data.post})")&&view.includes("savedEdit={savedEdit}"));
 assert.ok(live.includes("old.item.post.id!==patch.id")&&live.includes("setRemote(old=>old&&old.viewer===viewer")&&live.includes("setRelated(old=>old?"));
 assert.ok(live.includes("[clean,viewer,chosenKey,ownEdit]")&&live.includes("[chosen,clean,viewer,ownEdit]"));
 assert.ok(live.includes('const tag:PulseTopic=')&&live.includes('kind:"topic";topic:PulseTopic'));
 });
