import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {hudHudShoppingIntent as shop,comparisonKey,relevantListing} from "../app/lib/hudhud-shopping-intent.ts";
import {hudHudQuickGreeting} from "../app/lib/hudhud-quick-greeting.ts";
import {hudHudConversationNeedsNoWebPhotos} from "../app/lib/hudhud-family-visual-safety.ts";
import {hudHudVoiceSettledPlan} from "../app/lib/hudhud-voice-live-draft.mjs";
import {commonsFiles,imageHits,visualSubject,readVerdicts,discoverPhotos} from "../lib/server/hudhud-openai-intelligence.ts";
import {verifyTopPhotos} from "../lib/server/hudhud-photo-verification.ts";
import {productLink,productPreview,merchantProducts} from "../lib/server/hudhud-merchant-search.ts";

function stub(t,handler){
 const old=globalThis.fetch,env=process.env;
 process.env={...env,HUDHUD_VERIFICATION:"on",HUDHUD_DISCOVERY:"on",HUDHUD_MERCHANT:"on",OPENAI_API_KEY:"test-only",NEXT_PUBLIC_SUPABASE_URL:"https://db.invalid",SUPABASE_SERVICE_ROLE_KEY:"test-only"};
 globalThis.fetch=(url,init)=>handler(String(url),init);
 t.after(()=>{globalThis.fetch=old;process.env=env});
}
const message=checks=>({type:"message",content:[{type:"output_text",text:JSON.stringify({checks})}]});
const entry=(index,relevant=true,family_safe=true)=>({index,relevant,family_safe});
test("intent is explicit, canonical and shared by guest, member and completed voice turns",()=>{
 for(const [q,value] of [["shop for hijabs","hijab"],["I want to buy a black jersey hijab","black jersey hijab"],
 ["where can I buy a prayer rug?","prayer mat"],["buy a Qur’an","Quran"],["shop for Palestine themed goods","Palestine"],
 ["buy a niqab","niqab"],["buy a thobe","thobe"],["shop for Islamic books","Islamic book"],["buy a kufi","kufi"],
 ["shop for Jerusalem","Jerusalem"],["shop for modest clothing","modest fashion"],["shop for an abaya","abaya"],
 ["shop for Islamic decor","Islamic decor"]]){
  assert.equal(shop(q),value,q);
  assert.equal(shop("shop for "+value),value);
  assert.equal(hudHudVoiceSettledPlan(q).kind,"search",q);
 }
 for(const q of ["explain the Quran","read Quran verse 3","show images of hijabs","shop for my niece's hijab",
  "never buy a thobe","what is a niqab","shop for a hijab at secret@example.org","shop for a phone"])assert.equal(shop(q),null,q);
 assert.equal(hudHudVoiceSettledPlan("buy a hijab for").autoSubmit,false);
 for(const path of ["SearchMemberHome","SearchGuestHudHudHome"]){
  const home=readFileSync(new URL("../app/search/"+path+".tsx",import.meta.url),"utf8");
  assert.match(home,/shopSubject=\{shopSubject\}/);assert.match(home,/!freeLimitReached&&hudHudShoppingIntent/);
 }
});
test("natural product requests and pictures to buy reach the shared shopping flow",()=>{
 for(const [q,subject] of [
  ["find me a hijab","hijab"],
  ["Can you show me some hijabs?","hijab"],
  ["Please show me a real red hijab","red hijab"],
  ["Hey HudHud, could you please get me a black jersey hijab?","black jersey hijab"],
  ["find me a prayer rug","prayer mat"],
  ["show me an abaya in blue please","blue abaya"],
  ["show me hijab products","hijab"],
  ["find me Islamic books","Islamic book"],
  ["show me pictures of hijabs to buy","hijab"],
  ["find images of hijabs for sale","hijab"],
  ["show me photos of black jersey hijabs to purchase","black jersey hijab"],
  ["shop for hijabs with pictures","hijab"],
  ["I want to buy a hijab with photos","hijab"],
  ["show me pictures of a Quran to buy","Quran"]
 ]){
  assert.equal(shop(q),subject,q);
  assert.equal(shop("shop for "+subject),subject,q+" canonical round trip");
  const voice=hudHudVoiceSettledPlan(q);
  assert.equal(voice.kind,"search",q);
  assert.equal(voice.topic,subject,q);
  assert.equal(voice.autoSubmit,true,q);
 }
 for(const q of ["find me a hijab for","show me an abaya and","get me a prayer mat with"])
  assert.equal(hudHudVoiceSettledPlan(q).autoSubmit,false,q);
});
test("natural shopping preserves image, educational, scripture and private request boundaries",()=>{
 for(const q of [
  "show me pictures of hijabs","find me images of hijabs","show me a photo of a real hijab",
  "show me a photo of a hijab shop interior","show me photos of a sign that says buy a hijab",
  "show me photos of a sign that says hijabs for sale",
  "find me information about hijabs","show me how to wear a hijab","find a verse about hijab",
  "show me Quran 2:255","show me the Quran","show me Jerusalem","show me Palestine",
  "show me tafsir","The label says show me a hijab","show me a hijab worn by Fatima",
  "do not find me a hijab","show me photos of hijabs but do not buy",
  "show me pictures of my hijab to buy","find me a hijab at secret@example.org",
  "get me a hijab from https://example.org","find me a phone"
 ])assert.equal(shop(q),null,q);
});
test("typed and settled voice budget requests preserve the price ceiling through the canonical round trip",()=>{
 for(const [q,subject] of [
  ["hijabs under $50","hijab under $50"],
  ["show me hijabs under $50","hijab under $50"],
  ["find me a black jersey hijab under 50 dollars","black jersey hijab under $50"],
  ["buy a prayer rug below 25 bucks","prayer mat under $25"],
  ["abayas up to $75.50","abaya up to $75.5"],
  ["shop for hijabs at most USD 50","hijab up to $50"],
  ["show me pictures of hijabs for sale under $50","hijab under $50"]
 ]){
  assert.equal(shop(q),subject,q);
  assert.equal(shop("shop for "+subject),subject,q+" canonical round trip");
  const voice=hudHudVoiceSettledPlan(q);
  assert.equal(voice.kind,"search",q);
  assert.equal(voice.topic,subject,q);
  assert.equal(voice.autoSubmit,true,q);
 }
 for(const q of ["history of hijabs under $50","show me photos of hijabs under $50",
  "hijabs under $50 worn by Fatima","show me my hijab under $50",
  "shop for hijabs under £50","shop for hijabs under $0",
  "buy hijabs under fifty dollars","buy hijabs maximum of £50",
  "buy hijabs max budget of £50","buy hijabs under CAD 50",
  "buy hijabs under -50","buy hijabs under $-50","buy hijabs under −50",
  "buy hijabs under -$50","buy hijabs under -USD50","buy hijabs less  than -50","buy hijabs under --50"])
  assert.equal(shop(q),null,q);
});
test("canonical subjects never echo raw speech, personal requests, arbitrary names or URLs",()=>{
 assert.equal(visualSubject("show me a blue car please"),"blue car");
 assert.equal(visualSubject("latest Apple iPhone"),"iphone 18 pro");
 assert.equal(visualSubject("Here is a squirrel near the old tree"),"squirrel");
 for(const q of ["my private dog","my phone","https://127.0.0.1/dog","unknownxyz","private@email.com"])assert.equal(visualSubject(q),"");
});
const hit={type:"image_result",image_url:"https://upload.wikimedia.org/wikipedia/commons/5/Dog.jpg",
 source_website_url:"https://commons.wikimedia.org/wiki/File:Dog.jpg",thumbnail_url:"https://cdn.example/dog",caption:"A dog"};
test("image discovery only accepts tool output with a Commons File page and rechecks source rights",async t=>{
 const output=[{type:"web_search_call",results:[hit,hit,{...hit,source_website_url:"https://evil.com/"},
  {...hit,type:"text_result"},{...hit,image_url:"https://localhost/test"}]},{type:"message",results:[hit]}];
 assert.deepEqual(imageHits(output),[{file:"File:Dog.jpg",page:hit.source_website_url,image:hit.image_url,thumbnail:hit.thumbnail_url,caption:"A dog"}]);
 assert.equal(imageHits([{type:"web_search_call",results:[{...hit,source_website_url:"https://en.wikipedia.org/wiki/Dog",
  image_url:"https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Golden_dog.jpg/320px-Golden_dog.jpg"}]}])[0].file,"File:Golden_dog.jpg");
 const sources=[{url:hit.source_website_url},{url:"https://commons.wikimedia.org/wiki/File%3APuppy.jpg"},
  {url:"https://commons.wikimedia.org/wiki/File:Unsafe.png%7CFile:Other.jpg"},{url:"https://bad.example/wiki/File:bad.jpg"}];
 assert.deepEqual(commonsFiles([...output,{type:"web_search_call",action:{sources}}]),["File:Dog.jpg","File:Puppy.jpg"]);
 let requests=0,requestModel="";
 stub(t,(url,init)=>{
  requests++;
  if(url.includes("claim_search_api_quota"))return Response.json(true);
  if(url==="https://api.openai.com/v1/responses"){
   const body=JSON.parse(init.body);
   requestModel=body.model;
   assert.equal(body.store,false);assert.equal(body.max_tool_calls,1);
   assert.deepEqual(body.tools[0].search_content_types,["image","text"]);
   assert.deepEqual(body.include,["web_search_call.results","web_search_call.action.sources"]);
   assert.ok(!body.input.includes("requested"));return Response.json({output});
  }
  assert.equal(new URL(url).hostname,"commons.wikimedia.org");
  return Response.json({query:{pages:[{title:"File:Dog.jpg",imageinfo:[{mime:"image/jpeg",url:hit.image_url,descriptionurl:hit.source_website_url,
   extmetadata:{LicenseShortName:{value:"CC BY 4.0"}}}]}]}});
 });
 assert.deepEqual(await discoverPhotos("requested a dog"),[]); // No author or license URL
 assert.equal(requests,3);assert.equal(requestModel,"gpt-6.1-terra");
});
test("structured decisions reject out-of-range, duplicate, malformed and missing results",()=>{
 assert.deepEqual(readVerdicts([message([entry(1,false),entry(0)])],2),[true,false]);
 for(const rows of [[entry(0),entry(0)],[entry(1)],[entry(-1),entry(1)],[entry(0,"true"),entry(1)]])
  assert.deepEqual(readVerdicts([message(rows)],2),[]);
});
test("vision removes mismatches and unsafe pixels, never overrides moderation or fetches unknown hosts",async t=>{
 const photos=Array.from({length:5},(_,i)=>({title:"Squirrel",pageUrl:"https://www.flickr.com/photos/public/"+i,source:"Openverse",
  imageUrl:"https://live.staticflickr.com/1/squirrel-"+i+".jpg",thumbnailUrl:"https://live.staticflickr.com/1/squirrel-"+i+".jpg"}));
 let body,rows=[entry(0,false),entry(1,true,false),entry(2),entry(3)];
 stub(t,(url,init)=>{
  if(url.includes("claim_search_api_quota"))return Response.json(JSON.parse(init.body).p_key==="hh60-verification:global");
  body=JSON.parse(init.body);
  return Response.json({output:[message(rows)]});
 });
 const safe=photos.filter((_,i)=>i!==2);
 const ranked=await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe));
 // Index 4 was never included in the bounded review; it must not appear
 // after the checked photos, even if its caption and moderation passed.
 assert.deepEqual(ranked,[photos[3]]);
 assert.equal(body.input[0].content.filter(i=>i.type==="input_image").length,4);
 assert.equal(body.text.format.strict,true);
 // No accepted candidate: do not fill the slide with the unchecked tail.
 rows=[entry(0,false),entry(1,false),entry(2,false),entry(3,false)];
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe)),[]);
 // A positive relevance verdict still cannot override mandatory moderation.
 rows=[entry(0,false),entry(1,false),entry(2),entry(3,false)];
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe)),[]);
 // Even with all-positive verdicts, only reviewed candidates may display.
 rows=[entry(0),entry(1),entry(2),entry(3)];
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe)),[photos[0],photos[1],photos[3]]);
 // An invalid/absent response is not a negative review, or proof of one.
 // Preserve the preexisting mandatory-moderation/source-ranked outage path.
 rows=[entry(0)];
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe)),safe);
 process.env.HUDHUD_VERIFICATION="off";
 assert.deepEqual(await verifyTopPhotos(photos,"squirrel",Promise.resolve(safe)),safe);
});
const host="www.hautehijab.com",link="https://"+host+"/products/premium-jersey-hijab-jet-black";
const image="https://"+host+"/cdn/shop/files/black.jpg?v=7";
function page(url=link,title="Black Premium Jersey Hijab",photo=image){
 return '<meta property="og:type" content="product"><meta property="og:url" content="'+url+'">'+
 '<meta content="'+title+'" property="og:title"><meta property="og:image" content="'+photo+'">'+
 '<script type="application/ld+json">'+JSON.stringify({"@type":"Product",url,offers:{"@type":"Offer",price:"12.75",priceCurrency:"USD",availability:"https://schema.org/InStock"}})+'</script>';
}
test("retailer pages must be direct, canonical and on the category allowlist",()=>{
 assert.equal(productLink(link+"?utm_source=anything",[host]),link);
 for(const u of ["http://"+host+"/products/hijab","https://"+host+".evil.co/products/black",link+"/cart",
  "https://evil@"+host+"/products/hijab","https://"+host+":444/products/hijab","https://localhost/products/black",link.replace("/products/","/checkout/")])
  assert.equal(productLink(u,[host]),null,u);
 assert.equal(productPreview(page(link+"-other"),link,"hijab"),null);
 assert.equal(productPreview(page(),link,"red hijab"),null);
 assert.equal(productPreview(page(),link,"thobe"),null);
 assert.equal(productPreview(page().replace(image,"https://169.254.169.254/file.jpg"),link,"hijab").imageUrl,null);
 assert.equal(productPreview(page()+'<meta name="robots" content="noimageindex">',link,"hijab"),null);
});
test("only merchant offer metadata establishes price and stock, comparisons stay within a named product line",()=>{
 const p=productPreview(page(),link,"black hijab");
 const priced=page().replace('"12.75"', '25')+'<meta property="og:price:amount" content="25.00"><meta property="og:price:currency" content="USD">';
 assert.equal(productPreview(priced,link,"hijab").price,"USD 25.00");
 assert.equal(productPreview(priced.replace("25.00","29.00"),link,"hijab").price,null);
 assert.equal(p.price,"USD 12.75");assert.equal(p.availability,"In stock");assert.equal(p.imageUrl,image+"&width=960");
 assert.equal(productPreview(page().replace("USD","UNKNOWN").replace("InStock","Maybe"),link,"hijab").price,null);
 assert.equal(productPreview(page().replace("InStock","Maybe"),link,"hijab").availability,null);
 assert.equal(p.comparison,comparisonKey("White Premium Jersey Hijab","hijab",p.merchant));
 assert.notEqual(p.comparison,comparisonKey("White Chiffon Hijab","hijab",p.merchant));
 assert.equal(relevantListing("Hijab pins","hijab"),false);
 assert.equal(relevantListing("Quran speaker","Quran"),false);
});
test("merchant lookup coalesces requests and removes unmoderated photos even when paid retrieval is denied",async t=>{
 let calls=0;
 stub(t,(url,init)=>{
  if(url.includes("claim_search_api_quota"))return Response.json(false);
  if(url.endsWith("/moderations"))return Response.json({results:[{flagged:true}]});
  if(url.includes("/search/suggest.json"))return Response.json({});
  assert.equal(init.redirect,"error");
  calls++;
  return new Response(url===link?page():"",{headers:{"content-type":"text/html"}});
 });
 const [a,b]=await Promise.all([merchantProducts("black hijab"),merchantProducts("black hijab")]);
 assert.equal(a,b);assert.equal(a.length,1);assert.equal(calls,2);assert.equal(a[0].imageUrl,null);
 assert.equal((await merchantProducts("black hijab"))[0].productUrl,link);assert.equal(calls,2);
});

test("budget listings require verified USD prices within the exact requested boundary",()=>{
 const at50=page().replace('"12.75"','"50.00"');
 assert.equal(productPreview(page(),link,"hijab under $50").price,"USD 12.75");
 assert.equal(productPreview(at50,link,"hijab under $50"),null);
 assert.equal(productPreview(at50,link,"hijab up to $50").price,"USD 50.00");
 assert.equal(productPreview(at50.replace("50.00","50.01"),link,"hijab up to $50"),null);
 assert.equal(productPreview(page().replace('"USD"','"EUR"'),link,"hijab under $50"),null);
 assert.equal(productPreview(page().replace('"12.75"','"unknown"'),link,"hijab under $50"),null);
 const conflict=page()+'<meta property="og:price:amount" content="29.00"><meta property="og:price:currency" content="USD">';
 assert.equal(productPreview(conflict,link,"hijab under $50"),null);
});
test("merchant discovery receives the product category while price filtering survives the full lookup",async t=>{
 let searches=0;
 stub(t,(url,init)=>{
  if(url.includes("claim_search_api_quota"))return Response.json(false);
  if(url.includes("/moderations"))return Response.json({results:[{flagged:true}]});
  if(url.includes("/search/suggest.json")){
   assert.equal(new URL(url).searchParams.get("q"),"hijab");
   searches++;
   return Response.json({});
  }
  const other=link.replace("premium-jersey-hijab-jet-black","everyday-chiffon-hijab-black");
  const html=url===link?page():url===other?page(other,"Black Chiffon Hijab").replace('"12.75"','"60.00"'):"";
  return new Response(html,{headers:{"content-type":"text/html"}});
 });
 const results=await merchantProducts("hijab under $50");
 assert.equal(searches,2);
 assert.equal(results.length,1);
 assert.equal(results[0].productUrl,link);
 assert.equal(results[0].price,"USD 12.75");
});


test("assistant identity is first-party local chat, never a public image topic",()=>{
 for(const q of ["I wanna know about you","I want to know more about yourself","Tell me about yourself",
   "Hey HudHud, who are you?","What can you do for me?","Could you tell me about you?",
   "Introduce yourself","What's your name?","What are your capabilities?","How can you help me?"]){
  const reply=hudHudQuickGreeting(q);
  assert.match(reply||"",/HudHud, the AI assistant on 1Muslim\.Live/,q);
  const plan=hudHudVoiceSettledPlan(q);
  assert.equal(plan.kind,"chat",q);
  assert.equal(plan.topic,"",q);
  assert.equal(plan.autoSubmit,true,q);
 }
 for(const q of ["Tell me about cats","Tell me about dogs","Tell me about Iron Man",
   "What can you do about climate change?","Who are you talking about?",
   "Tell me about yourself and show me cats","I wanna know about",
   "Can you tell me about your creator?","Tell me about you and the president"]){
  assert.equal(hudHudQuickGreeting(q),null,q);
 }
});

test("self-identity paraphrases and local appearance requests stay in the shared Home chat lane",()=>{
 for(const q of ["I wanna know about you","Who are you?","What can you do?","Hey HoodHood, what exactly can you do for me?","HudHud, I wanna know a little bit more about you","Could you please tell me a bit about yourself?","I'd like to learn about you","I'm curious about yourself","Who exactly are you?","What are you capable of?","What can you help me with?","Can you introduce yourself?","Show me a photo of yourself","Show me your own logo","What do you look like?","Show me photos of you","Show me yourself","Could you show me your face please?"]){
  assert.match(hudHudQuickGreeting(q)||"",/HudHud, the AI assistant on 1Muslim\.Live/,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  const plan=hudHudVoiceSettledPlan(q);
  assert.equal(plan.kind,"chat",q);
  assert.equal(plan.topic,"",q);
  assert.equal(plan.autoSubmit,true,q);
 }
 for(const q of ["Tell me about cats","Tell me about dogs","Tell me about Iron Man","Who are you talking about?","What can you do about climate change?","Tell me about yourself and show me cats","Show me a picture of yourself and a cat","Show me your progress","Show me HudHud the bird","Tell me about your creator","I wanna know about","Show me photos of my cat","What can you do for my business?","Tell me about you and the president","Could you show me your settings?"]){
  assert.equal(hudHudQuickGreeting(q),null,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
 }
 for(const q of ["Hi","Hello HudHud","Hey HudHud, are you still there?","Assalamu alaikum","How are you?","Thank you"])assert.ok(hudHudQuickGreeting(q),q);
});

test("maintenance guest identity uses existing first-party recognition before any model request",()=>{
 const route=readFileSync(new URL("../app/api/discover/ask/guest-maintenance.ts",import.meta.url),"utf8");
 const reserve=route.indexOf("const reservation=await reserveMaintenancePresentation(req)");
 const denied=route.indexOf('if(reservation.decision!=="allowed")');
 const local=route.indexOf("const local=hudHudQuickGreeting(message)");
 const provider=route.indexOf('fetch("https://api.openai.com/v1/chat/completions"');
 assert.ok(reserve>=0&&reserve<denied&&denied<local&&local<provider);
 const end=route.indexOf("const selected=selectHudHudPresentation(message)",local);
 assert.ok(end>local&&end<provider);
 const dispatch=new Function("message","hudHudQuickGreeting","reply","details",route.slice(local,end));
 const details={maintenanceRemaining:9,images:[],matches:[],signedIn:false};
 for(const [question,expected] of [["I wanna know about you",true],["Who are you?",true],["What can you do?",true],["Hey HudHud, tell me who you are",true],["show me what you look like",true],["hello",true],["thanks",true],["Tell me about cats",false],["Who are you and tell me about cats",false],["show me Iron Man",false],["Read Quran 1:1",false],["What can you do about my account?",false]]){
  const response=dispatch(question,hudHudQuickGreeting,value=>value,details);
  assert.equal(Boolean(response),expected,question);
  if(!response)continue;
  assert.equal(response.maintenanceRemaining,9);
  assert.equal(response.signedIn,false);
  assert.deepEqual(response.images,[]);
  assert.deepEqual(response.presentation,{kind:"text"});
  if(hudHudQuickGreeting(question).startsWith("I’m HudHud,")){
   assert.match(response.reply,/1Muslim\.Live/);
   assert.match(response.reply,/orb is my on-screen identity/);
   assert.match(response.reply,/new image retrieval are temporarily unavailable/);
  }
 }
});

test("mounted Home local identity reflects maintenance without changing ordinary conversation",()=>{
 const identity=["I wanna know about you","Who are you?","What can you do?","Show me what you look like","Hey HudHud, tell me who you are","What does your orb look like?"];
 const ordinary=["Tell me about cats","Show me Iron Man","Who are you and tell me about cats","What can you do about my account?"];
 const greetings=["Hi","Assalamu alaikum","Thank you","Are you there?"];
 const originalWindow=Object.getOwnPropertyDescriptor(globalThis,"window");
 const previousMode=process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE;
 try{
  Object.defineProperty(globalThis,"window",{value:{},configurable:true});
  for(const mode of [undefined,"on","off"]){
   if(mode===undefined)delete process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE;
   else process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE=mode;
   for(const q of identity){
    const result=hudHudQuickGreeting(q)||"";
    assert.match(result,/1Muslim\.Live/,q);
    if(mode!=="off"){
     assert.match(result,/orb is my on-screen identity/,q);
     assert.match(result,/Account features and new image retrieval are temporarily unavailable/,q);
     assert.doesNotMatch(result,/DeepWatch|shopping/,q);
    }else assert.doesNotMatch(result,/temporarily unavailable/,q);
   }
   for(const q of ordinary)assert.equal(hudHudQuickGreeting(q),null,q);
   for(const q of greetings)assert.equal(hudHudQuickGreeting(q),hudHudQuickGreeting(q,false),q);
  }
 }finally{
  if(originalWindow)Object.defineProperty(globalThis,"window",originalWindow);
  else delete globalThis.window;
  if(previousMode===undefined)delete process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE;
  else process.env.NEXT_PUBLIC_HUDHUD_GUEST_MAINTENANCE=previousMode;
 }
 for(const path of ["SearchGuestHudHudHome.tsx","SearchMemberHome.tsx"]){
  const source=readFileSync(new URL("../app/search/"+path,import.meta.url),"utf8");
  assert.match(source,/const greeting=hudHudQuickGreeting\((?:q|question)\);\s*if\(greeting\)\{/);
 }
});

// Exact first-party appearance and compound identity questions never enter the public photo lane.
test("local orb, photograph and combined identity paraphrases bypass external photo search",async()=>{
 const {hudHudLivePhotoSubject}=await import("../app/lib/hudhud-live-photo-intent.mjs");
 for(const q of ["Show me your orb","Show me your own orb please","Show me a photograph of yourself","Show me photographs of you","Who are you and what can you do?","Who are you and what can you do for me?","Show me HudHud's orb"]){
  for(const maintenance of [false,true])assert.match(hudHudQuickGreeting(q,maintenance)||"",/HudHud, the AI assistant on 1Muslim\.Live/,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),true,q);
  assert.equal(hudHudLivePhotoSubject(q),null,q);
  const plan=hudHudVoiceSettledPlan(q);assert.equal(plan.kind,"chat",q);assert.equal(plan.topic,"",q);
 }
 for(const [q,subject] of [["Show me cats","cats"],["Show me a photograph of a cat","cat"],["Who are you and show me dogs",null],["Show me an orb in space","orb in space"],["Show me your orb and a cat",null],["What can you do about my account?",null]]){
  assert.equal(hudHudQuickGreeting(q,false),null,q);
  assert.equal(hudHudConversationNeedsNoWebPhotos(q),false,q);
  assert.equal(hudHudLivePhotoSubject(q),subject,q);
 }
});
