import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as crypto from "node:crypto";
import ts from "typescript";
import {planHomeFrames} from "../app/lib/hudhud-continuity.ts";
import * as learning from "../app/lib/hudhud-visual-learning.ts";
import * as rates from "../app/lib/hudhud-intelligence-lab.mjs";
import * as visual from "../app/lib/hudhud-visual-training.ts";
import {visualEvidence,visualLock} from "../app/lib/hudhud-open-visual-intent.ts";
import * as policy from "../app/api/admin/hudhud-voice/authorization.ts";
import * as accessLadder from "../app/lib/hudhud-access-ladder.mjs";
import * as topics from "../app/lib/hudhud-public-scene-topics.ts";
import * as filmstrip from "../app/lib/hudhud-smart-photo-filmstrip.ts";
import * as presentationTopic from "../app/lib/hudhud-presentation-topic.ts";
import {parseImageQuotaNotice,imageQuotaMessage,publishImageQuotaNotice} from "../app/lib/hudhud-image-quota-notice.ts";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const row=(candidate,score,opts={})=>({version:visual.visualVersion,target:"dog",candidate,score,
 action:score===1?"reject":"rate",mode:"act",round:candidate,held_out:false,...opts});

test("sentence offsets lock the exact species, product variant, color and year",()=>{
 const text="A dog is running. Squirrels gather food.";
 assert.equal(visual.sentenceSubject("",text,5).trim(),"A dog is running.");
 assert.match(visual.sentenceSubject("",text,23),/Squirrels/);
 for(const [target,title,ok] of [
  ["blue whale","Dark Blue Whale Amigurumi",false],["red panda","Red panda figurine",false],
  ["blue whale","Balaenoptera musculus, blue whale MV blubber 2",false],
  ["blue whale amigurumi","Baby blue whale amigurumi",true],
  ["red panda","Giant panda",false],["blue whale","Balaenoptera musculus",true],
  ["blue whale","Blue sky over a humpback whale",false],["mountain lion","Sea lion",false],
  ["show me a blue car","blue lake",false],["black laptop","black laptop bag",false],
  ["latest Apple iPhone","iPhone 18 Pro photography Ostrów Tumski",false],
  ["iPhone 18 Pro","Sunset shot on iPhone 18 Pro",false],
  ["Galaxy S26 Ultra","Samsung Galaxy S26 Ultra",true],
  ["Galaxy S26 Ultra","Samsung Galaxy S26",false],
  ["dog running animal","Running Dog",true],["dog","hot dogs",false],["dog","dog tags",false],
  ["dog","German Shepherd",true],["dog","Yorkshire Terrier",true],["dog","A shepherd with sheep",false],
  ["new iPhone 17 Pro","iPhone 17 Pro",true],["new iPhone 17 Pro","iPhone 18 Pro",false],
  ["new Apple products 2020","Apple iPhone 12 (2020)",true],["new Apple products 2020","2020 fruit basket",false],
  ["squirrel","Red squirrel",true],["squirrel","Pelican in flight",false],
  ["squirrel","squirrel monkey",false],["black dog","white Labrador dog",false],
  ["new Apple products","Vintage Apple Macintosh",false],["new Apple products","NEW APPLE PRODUCT",false],
  ["latest Apple iPhone","iPhone 18 Pro",true],["iPhone 18 Pro","iPhone 18 Pro Max",false],
  ["2025 iPhone 17","2024 iPhone 17",false],["blue car","red car",false]
 ])assert.equal(visual.matchesContext(title,target,Date.parse("2026-12-09")),ok,target+" / "+title);
 assert.equal(visual.matchesContext("iPhone 18 Pro","new Apple products",Date.parse("2027-03-10")),false);
 assert.notEqual(visual.contextKey("white dog"),visual.contextKey("dog"));
 assert.equal(visual.contextKey("squirrel animal"),visual.contextKey("squirrels"));
});

test("the actual Home compound filter accepts a model caption, not literal-fruit or stale results",()=>{
 const lock=visualLock("Show me new Apple products");
 assert.ok(lock);
 assert.equal(visualEvidence("NEW APPLE PRODUCT",lock),false);
 assert.equal(visualEvidence("Vintage Apple Macintosh",lock),false);
 const fresh=Date.now()<=Date.parse(visual.productReference.expires);
 assert.equal(visualEvidence("Silver Apple iPhone 18 Pro (2026-11-13)",lock),fresh);
 if(fresh){
  assert.equal(visual.contextKey(lock),visual.contextKey(visual.productReference.model));
  assert.equal(visual.publicTarget(lock),visual.productReference.model);
 }
});

test("interim speech only yields public labels. Ratings are whole commands",()=>{
 for(const term of visual.concepts)assert.equal(visual.publicTarget(term),term);
 for(const text of ["my account with cats","no images of cats","cats or squirrels","private dog",
  "my son likes a dog","prophet and dog","https://example.com/dog","a dog at 123 Main St","hot dogs","don't show a dog"])
  assert.equal(visual.publicTarget(text,true),"",text);
 assert.equal(visual.publicTarget("I am talking about cats and they love food",true),"cat");
 assert.equal(visual.publicTarget("show me a squirrel",true),"squirrel");
 assert.deepEqual(["skip","yes","no","four stars","I give it a 3","five dogs","right next to a bird"].map(visual.voiceScore),[0,5,1,4,3,null,null]);
});

test("skip takes the highest eligible rating, never an empty round or a correction",()=>{
 assert.equal(visual.bestRated([]),undefined);
 assert.equal(visual.bestRated([row("a",2),row("b",4)]).candidate,"b");
 assert.equal(visual.bestRated([row("a",1),row("a",4),row("b",4,{correction:"wrong"}),row("c",1)]),undefined);
 const feedback=[row("a",1),row("b",4,{action:"skip"}),row("c",2),row("d",1,{held_out:true})];
 assert.deepEqual(visual.feedbackOrder(["a","c","d","b"],feedback,x=>x),["b","d"]);
 assert.deepEqual(visual.feedbackOrder(["a","b"],[row("a",1,{version:"obsolete"})],x=>x),["a","b"]);
 assert.equal(visual.nextDrill([row("dog",5)],["dog","squirrel"],"",()=>0),"squirrel");
});

test("held-out evaluation counts first candidates once and reverts thresholds on regression",()=>{
 const train=Array.from({length:6},(_,i)=>row("a"+i,5));
 const held=train.map((r,i)=>({...r,held_out:true,score:1}));
 assert.equal(visual.dashboard(train)[0].level,"Unknown");
 assert.equal(visual.dashboard([{...held[0],score:5},...held])[0].accuracy,0);
 assert.equal(visual.dashboard([...held,row("b",5,{target:"squirrel",held_out:true})])[0].level,"Low");
 assert.equal(visual.detectionDelay(train,"dog",true),260);
 assert.equal(visual.detectionDelay([...held,...train],"dog",true),320);
 assert.equal(visual.detectionDelay(train,"dog",false),320);
});

// Exercise the actual handlers and HMAC implementation with synthetic sessions,
// database rows and provider responses. No credentials or network are needed.
function compile(path,deps,fetcher){
 const output=ts.transpileModule(read(path),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const exports={};
 Function("exports","require","process","fetch","window",output)(exports,key=>{
  const item=deps[key.split("/").at(-1)];assert.ok(item,"unexpected dependency "+key);return item;
 },{env:{SUPABASE_SERVICE_ROLE_KEY:"fixture-only",NEXT_PUBLIC_SUPABASE_URL:"https://example.org"}},fetcher,{setTimeout});
 return exports;
}
function fixture(){
 const id=crypto.randomUUID(),owner={email:"hudhudbyelmi@gmail.com",email_confirmed_at:"confirmed",id};
 const state={user:owner,owner,rows:[],verified:true,quota:"allowed",searches:0};
 const db={from(name){
  const filters=[];
  const select={select:()=>select,eq:(k,v)=>{filters.push(r=>r[k]===v);return select},
   is:(k,v)=>{filters.push(r=>(r[k]??null)===v);return select},order:()=>select,
   maybeSingle:()=>({data:name==="hudhud_visual_owner"?(filters.every(f=>f({user_id:id}))?{user_id:id}:null):
    state.rows.find(r=>filters.every(f=>f(r)))||null}),range:()=>select,
   limit:()=>select,abortSignal:()=>select,
   insert:r=>{
    if(state.rows.some(old=>old.id===r.id))return {error:{code:"23505"}};
    state.rows.unshift({created_at:new Date().toISOString(),...r});return {}
   },update:patch=>{select.patch=patch;return select},
   then(resolve){const data=state.rows.filter(r=>filters.every(f=>f(r)));
    if(select.patch)for(const r of data)Object.assign(r,select.patch);
    resolve({data})}};
  return select;
 }};
 const deps={"node:crypto":crypto,"stripe-unlocked":{adminDb:()=>db,authenticatedUser:()=>state.user},
  "hudhud-smart-photo-filmstrip.ts":filmstrip,
  "hudhud-visual-training":visual,"hudhud-visual-learning":learning,"hudhud-intelligence-lab.mjs":rates,"authorization":policy,"hudhud-public-scene-topics":topics,
  "server":{NextResponse:{json:(data,options)=>({...options,data})}},
  "hudhud-family-visual-safety":{hudHudFamilyPhotoMetadataAllowed:p=>!p.unsafe},
  "search-api-quota":{claimSearchQuota:()=>state.quota}};
 deps["hudhud-visual-owner"]=compile("lib/server/hudhud-visual-owner.ts",deps);
 deps["hudhud-visual-releases"]=compile("lib/server/hudhud-visual-releases.ts",deps);
 const feedback=compile("lib/server/hudhud-visual-feedback.ts",deps);
 const dog=feedback.reserves[0];
 const base={results:[dog,{...dog,imageUrl:"https://example.org/2"},feedback.reserves[1],
  {...dog,unsafe:true,imageUrl:"https://example.org/unsafe"},{...dog,license:"",imageUrl:"https://example.org/nolic"}]};
 deps["hudhud-visual-feedback"]={...feedback,verifyPixels:()=>state.verified};
 deps["one-muslim-image-search"]={cachedSearchImages:()=>null,searchImages:()=>{state.searches++;return base}};
 const route=compile("app/api/admin/hudhud-visual/route.ts",deps);
 const nextUrl=new URL("https://example.org/api/admin/hudhud-visual?history");
 const get=()=>route.GET({nextUrl});
 const meta={round:crypto.randomUUID(),target:"dog",mode:"home"};
 const post=(body,origin=nextUrl.origin)=>route.POST({nextUrl,headers:new Headers({origin,"Content-Type":"application/json"}),
  text:async()=>JSON.stringify({...meta,id:crypto.randomUUID(),...body})});
 const home=()=>{
  const membership={select:()=>membership,eq:()=>membership,maybeSingle:()=>({data:null})};
  const db={auth:{getUser:async()=>({data:{user:state.user}})},rpc:()=>({data:false}),from:name=>{assert.equal(name,"membership_access");return membership}};
  const usage={select:()=>usage,eq:()=>usage,maybeSingle:()=>({data:{turns_used:100}})};
  const service={from:()=>usage,rpc:(key,args)=>{
   if(key==="claim_search_api_quota")return {data:!state.throttled};
   if(key==="reserve_hudhud_tier_turn"){assert.equal(args.p_limit,50);if(state.imageDenial){state.reservations=(state.reservations||0)+1;return {data:1}}return {data:null}}
   if(key==="refund_discover_hudhud_turn"){state.refunds=(state.refunds||0)+1;return state.refundFails?{error:{code:"fixture-refund-failed"}}:{data:null}}
   throw Error("Unexpected RPC "+key);
  }};
  const route=compile("app/api/discover/ask/route.ts",new Proxy({...deps,
   server:{...deps.server,createClient:()=>db},"stripe-unlocked":{adminDb:()=>service},
   "hudhud-home-conversation":{homeContext:()=>[]},
   "hudhud-access-ladder.mjs":accessLadder,
   "hudhud-image-quota-notice":{IMAGE_QUOTA_CODE:"HUDHUD_IMAGE_QUOTA_REACHED",imageQuotaMessage},
   "search-api-quota":{claimSearchQuota:async(_req,kind,capture)=>{assert.equal(kind,"images");if(state.imageDenial){capture.pending=Promise.resolve(state.imageDenial);return "limited"}return "allowed"}},
   "hudhud-member-context":{loadHudHudMemberSnapshot:()=>({}),parseHudHudRememberRequest:()=>null,isHudHudIdentityQuestion:()=>false},
   "hudhud-direction-intent.mjs":{hudHudCompassFeatureReply:()=>null},
   "hudhud-presentation":{selectHudHudPresentation:()=>({kind:"image",query:"cats"})},
   "hudhud-cell-science-media":{hudHudCellScienceQuery:()=>""},
   "hudhud-image-rank":{rankHudHudImageResults:items=>[...items].reverse()},
   "one-muslim-image-search":{cachedSearchImages:()=>state.imageDenial?null:base}
  },{get:(object,k)=>object[k]||{}}));
  return ()=>route.POST({headers:new Headers(),json:async()=>({message:"show me cats"})});
 };
 return {get,post,meta,state,dog,base,feedback,home,ownerCheck:deps["hudhud-visual-owner"].visualOwner};
}
test("image budget denial refunds a reserved membership turn before returning a typed quota notice",async()=>{
 const {state,home}=fixture();
 state.user={...state.owner,id:crypto.randomUUID()};
 state.imageDenial={scope:"shared-daily",limit:1000,resetAt:new Date(Date.now()+3600000).toISOString()};
 const ask=home();const denied=await ask();
 assert.equal(denied.status,429);assert.equal(denied.data.code,"HUDHUD_IMAGE_QUOTA_REACHED");
 assert.deepEqual(denied.data.imageQuota,state.imageDenial);assert.equal(state.reservations,1);assert.equal(state.refunds,1);
 state.refundFails=true;const failed=await ask();assert.equal(failed.status,503);
 assert.equal(failed.data.code,"HUDHUD_REPLY_UNAVAILABLE");assert.match(failed.data.error,/restoration could not be confirmed/);
 assert.equal(state.refunds,2);assert.equal(failed.data.imageQuota,undefined);
});
test("GET, every write and every provider request require confirmed, bound owner and same origin",async()=>{
 const {state,get,post}=fixture();
 for(const user of [null,{...state.owner,email:"member@example.org"},{...state.owner,id:crypto.randomUUID()},{...state.owner,email_confirmed_at:null}]){
  state.user=user;
  assert.equal((await get()).status,403);
  for(const op of ["find","skip","rate","undo","activate","rollback"])assert.equal((await post({op})).status,403);
 }
 state.user=state.owner;
 assert.equal((await get()).status,200);
 assert.equal((await post({op:"find"},"https://attacker.example")).status,403);
 assert.equal((await post({op:"find",target:"private transcript"})).status,400);
 state.quota="limited";assert.equal((await post({op:"find"})).status,429);
 assert.equal(state.searches,0);assert.equal(state.rows.length,0);
});
test("unsafe, mismatched or unverified sources cannot be approved. Signed votes require activation and rollback restores the baseline",async()=>{
 const {state,get,post,dog,base,feedback}=fixture();
 const find=async extra=>(await post({op:"find",match:dog.pageUrl,...extra})).data.photos;
 state.verified=false;
 assert.equal((await find()).length,0);
 const [negative]=await find({rejectOnly:true});
 assert.equal((await post({op:"rate",ticket:negative.ticket,score:5})).status,400);
 state.verified=true;
 assert.equal((await find({mode:"visual"})).length,2);
 const [{ticket}]=await find();
 const rate={op:"rate",ticket,score:5};
 for(const change of [{target:"cat"},{ticket:ticket+"0"},{round:crypto.randomUUID()},{mode:"act"},{correction:"wrong"},{score:0}])
  assert.equal((await post({...rate,...change})).status,400);
 const saved=await post({op:"rate",ticket:negative.ticket,score:1});
 assert.equal(saved.status,200);
 const rank=async()=>(await feedback.rankedVisuals(base,"dog")).results;
 assert.equal((await rank())[0],dog);
 const revision=(await get()).data.status.revision;
 const published=await post({op:"activate",revision});
 assert.equal(published.status,200);
 assert.equal((await rank()).includes(dog),false);
 assert.equal((await post({op:"activate",revision})).status,409);
 assert.equal((await post({op:"undo",id:saved.data.saved})).status,200);
 assert.equal((await rank()).includes(dog),false);
 assert.equal((await post({op:"rollback",revision:(await get()).data.status.revision})).status,200);
 assert.equal((await rank())[0],dog);
 assert.equal((await post({op:"skip"})).data.retained,null);
});
test("real skip handler retains the four, scoped to one round",async()=>{
 const {post,state}=fixture();
 const photos=(await post({op:"find",mode:"visual"})).data.photos;
 for(const [i,score] of [4,2].entries())assert.equal((await post({op:"rate",mode:"visual",ticket:photos[i].ticket,score})).status,200);
 assert.equal((await post({op:"skip",mode:"visual",round:crypto.randomUUID()})).data.retained,null);
 assert.equal((await post({op:"skip",mode:"visual"})).data.retained,4);
 assert.equal(state.rows.length,2);
 assert.ok(state.rows.some(r=>r.candidate===photos[0].candidate&&r.score===4));
});
test("the intro's independent overlay respects reduced motion and both renderers use night material",()=>{
 assert.match(read("app/search/HudHudArrival.tsx"),/prefers-reduced-motion: reduce/);
 assert.match(read("app/search/hudhud-continuity.css"),/\.hhPanes>\.hhArrival\{z-index:3/);
 assert.match(read("app/components/HudHudNanoWebGL.tsx"),/mix\(pearl,carbon,uNight\)/);
 assert.match(read("app/components/HudHudNanoOrb.tsx"),/data-night/);
 const studio=read("app/search/HudHudVisualMode.tsx");
 assert.ok(studio.includes('begin(nextDrill(rows,catalog[d.category],target),false,"visual")'));
 assert.ok(studio.includes('op:"find",mode:roundMode'));
 for(const guard of ["phase.current<3","decodeHomePhoto(img,img.src)","key!==round.current","!img.isConnected","!tried.current.has","document.hidden"])assert.ok(studio.includes(guard));
});

test("shared cat lookup A, corrected three, alternate B, activated five, back/edit and stale revision",async()=>{
 const {state,post,base,dog,feedback,get,ownerCheck,home}=fixture();
 assert.equal(await ownerCheck(state.owner),state.owner.id);
 assert.equal(await ownerCheck({...state.owner,id:crypto.randomUUID()}),null);
 assert.equal(await ownerCheck(null),null);
 const a={...dog,title:"Sleeping domestic cat",imageUrl:"https://example.org/cat/a"};
 const b={...dog,title:"Portrait of a cat",imageUrl:"https://example.org/cat/b"};
 const c={...dog,title:"Grey cat",imageUrl:"https://example.org/cat/c"};
 base.results=[a,b,c];
 const ask=home();
 state.user={...state.owner,id:crypto.randomUUID()};
 assert.equal((await ask()).status,429);
 state.user=state.owner;state.throttled=true;
 assert.equal((await ask()).status,503);
 state.throttled=false;
 const original=await ask();
 assert.equal(original.status,200);
 assert.equal(original.data.unlocked,false);
 assert.equal(original.data.remaining,null);
 assert.equal(original.data.images[0].imageUrl,a.imageUrl);
 const item={mode:"visual",target:"cat"};
 const rank=async(q="cats",results=base.results)=>feedback.rankedVisuals({...base,results},q);
 for(const q of ["cats","show me cats","images of cats","domestic cat animal"])assert.equal(visual.searchTerm(q),"cat");
 assert.equal(visual.searchTerm("black cats"),"black cats");
 const find=async()=>(await post({...item,op:"find"})).data.photos;
 const photos=await find();
 assert.equal((await rank()).results[0].imageUrl,photos[0].imageUrl);
 const vote=(n,score,opts={})=>post({...item,op:"rate",ticket:photos[n].ticket,score,...opts});
 const details={correction:"Better for sleeping cats",better:"sleeping cat"};
 assert.equal((await vote(0,3,details)).status,400);
 const first=await vote(0,3,{...details,confirmed:true});
 assert.equal(first.status,200);
 assert.equal((await vote(0,3)).status,409);
 assert.equal((await vote(1,5)).status,200);
 const reserve=await vote(2,4);assert.equal(reserve.data.status.pending,3);
 assert.equal((await rank()).results[0],a);
 const published=await post({op:"activate",revision:reserve.data.status.revision});
 assert.equal(published.status,200);
 assert.equal(published.data.status.pending,0);
 const after=await rank("cats");
 assert.deepEqual(after.results,[b,c]);assert.equal(after.preferredUrl,b.imageUrl);
 assert.equal(after.visualRevision,published.data.status.version);
 assert.equal((await rank("cat",[a,c])).results[0],c);
 assert.equal((await rank("sleeping cats",[c,a])).results[0],a);
 assert.equal((await rank("sitting cats",[c,a])).results[0],c);
 assert.equal((await find())[0].imageUrl,b.imageUrl);
 const answer=(await ask()).data;
 assert.equal(answer.visualRevision,after.visualRevision);
 assert.equal(answer.images[0].imageUrl,b.imageUrl);
 assert.equal(planHomeFrames(answer.images,"cats",["Grey cat"])[0].imageUrl,b.imageUrl);
 assert.deepEqual(base.results,[a,b,c]);
 const edited=await vote(0,5,{previous:first.data.saved});
 assert.equal(edited.data.rows.length,3);
 assert.equal(edited.data.status.pending,1);
 assert.equal(edited.data.rows[0].round,first.data.rows[0].round);
 assert.equal(edited.data.rows.filter(r=>r.candidate===photos[0].candidate).length,1);
 assert.equal((await vote(0,1,{previous:first.data.saved})).status,409);
 const again=await post({op:"activate",revision:(await get()).data.status.revision});
 assert.equal(again.status,200);
 assert.equal((await rank()).results[0],a);
 assert.equal((await post({op:"rollback",revision:again.data.status.revision})).status,200);
 assert.deepEqual((await rank()).results,[b,c]);
});
test("Act First settles public labels only, recognizes color with filler and resets locally",()=>{
 const intent=learning.liveVisualIntent;
 assert.equal(intent("the topic is red and I am still talking").color?.hex,"#ff0000");
 assert.equal(intent("the topic is red panda").topic,"red panda");
 assert.equal(intent("show me cats").topic,"cat");
 assert.equal(intent("show me cats now dogs").topic,"dog");
 assert.equal(intent("tell me about cats never mind").reset,true);
 assert.equal(intent("tell me about cats never mind").topic,"");
 for(const s of ["my account with cats","cats or dogs","john@example.org loves dogs","no photos of kittens","cats at 12 Main Street"])assert.equal(intent(s).topic,"");
 assert.equal(learning.suggestedContext("Better for sleeping cats","cat"),"sleeping cat");
 const sample={key:"cat · image · cache",valid:true,failure:false,paint:125};
 const stats=learning.timingStats([sample,{...sample,paint:55},{...sample,paint:1,valid:false,failure:true},{...sample,paint:2,key:"dog"}],sample.key);
 assert.deepEqual(stats,{count:2,fastest:55,median:55,p95:125,failures:1});
});

test("undo, resave and edit keep one effective slide and one pending change",async()=>{
 const {post}=fixture(),mode="visual";
 const [{ticket}]=(await post({op:"find",mode})).data.photos;
 const rate=extra=>post({op:"rate",ticket,score:5,mode,...extra});
 const first=await rate();
 assert.equal((await post({op:"undo",id:first.data.saved})).data.status.pending,0);
 const next=await rate();
 assert.equal(next.status,200);
 assert.notEqual(first.data.saved,next.data.saved);
 const edited=await rate({previous:next.data.saved,score:4});
 assert.equal(edited.data.rows.length,1);
 assert.equal(edited.data.status.pending,1);
 assert.equal(edited.data.rows[0].round,next.data.rows[0].round);
 assert.equal((await post({op:"undo",id:edited.data.saved})).data.rows[0].score,5);
 assert.equal((await rate({previous:next.data.saved,score:1})).status,200);
});
test("public and verified owner each have separate 1000-image daily pools; paid provider limits stay intact",async()=>{
 const claims=[],counts=new Map([["images:global",1000]]);
 let owner=null,serviceReady=true;
 const quota=compile("lib/server/search-api-quota.ts",{"node:crypto":crypto,
  "guest-maintenance.ts":{GUEST_MAINTENANCE:false},
  "maintenance-quota.ts":{maintenanceProviderQuota:async()=>{throw new Error("Normal mode must not use maintenance quota")}},
  "hudhud-visual-owner":{visualOwner:async()=>owner}
 },async(_,req)=>{
  const body=JSON.parse(req.body);claims.push(body);
  if(!serviceReady)return {ok:false};
  const count=counts.get(body.p_key)??0;
  if(count>=body.p_max)return {ok:true,json:async()=>false};
  counts.set(body.p_key,count+1);
  return {ok:true,json:async()=>true};
 });
 const check=(ip="guest",kind="images",extra={})=>quota.claimSearchQuota({
  headers:new Headers({"x-real-ip":ip,...extra})},kind);
 assert.equal(await check(),"limited");
 assert.equal(claims.at(-1).p_key,"images:global");
 assert.equal(claims.at(-1).p_max,1000);
 assert.equal(await check("guest","images",{"x-admin":"true","x-email":"owner@example.org"}),"limited");
 owner=crypto.randomUUID();
 let start=claims.length;
 assert.equal(await check("owner-first"),"allowed");
 const personal=claims.at(-1);
 const expectedKey="images:owner:"+crypto.createHmac("sha256","fixture-only").update(owner).digest("hex").slice(0,40);
 assert.deepEqual(claims.slice(start),[{p_key:expectedKey,p_max:1000,p_window_seconds:86400}]);
 assert.equal(counts.get("images:global"),1000);
 // New devices/IPs do not renew the owner account's atomic allowance.
 counts.set(personal.p_key,999);
 assert.equal(await check("owner-second"),"allowed");
 assert.equal(claims.at(-1).p_key,personal.p_key);
 start=claims.length;
 assert.equal(await check("owner-third"),"limited");
 assert.equal(claims.length-start,1);
 assert.equal(claims.at(-1).p_key,personal.p_key);
 // Do not loosen independent paid reservations, even for the owner.
 counts.set("hh60-verification:global",120);
 assert.equal(await quota.claimIntelligenceUnit("verification"),false);
 assert.equal(claims.at(-1).p_max,120);
 counts.set("shop:v:"+crypto.createHmac("sha256","fixture-only").update("owner-third").digest("hex").slice(0,40),8);
 assert.equal(await check("owner-third","shop"),"limited");
 serviceReady=false;
 assert.equal(await check("owner-fourth"),"unavailable");
 assert.equal(await quota.claimIntelligenceUnit("verification"),false);
 serviceReady=true;owner=null;
 counts.set("images:global",399);
 assert.equal(await check(),"allowed");
 assert.equal(counts.get("images:global"),400);
 assert.equal(await check("another-visitor"),"allowed");
 assert.equal(counts.get("images:global"),401);
 counts.set("images:global",999);
 assert.equal(await check(),"allowed");
 assert.equal(counts.get("images:global"),1000);
 assert.equal(await check(),"limited");
});
test("actual quota row supplies the final permitted request and next denial with the same reset",async()=>{
 const counts=new Map([["images:global",999]]);
 const reset=new Date(Date.now()+3600_000).toISOString();
 let owner=null,readable=true;
 const quota=compile("lib/server/search-api-quota.ts",{"node:crypto":crypto,
  "guest-maintenance.ts":{GUEST_MAINTENANCE:false},
  "maintenance-quota.ts":{maintenanceProviderQuota:async()=>{throw new Error("Normal mode must not use maintenance quota")}},
  "hudhud-visual-owner":{visualOwner:async()=>owner}
 },async(url,req)=>{
  if(url.includes("/rest/v1/search_api_rate_limits?")){
   assert.equal(req.headers.apikey,"fixture-only");
   const key=new URL(url).searchParams.get("request_key").slice(3);
   return {ok:readable,json:async()=>[{hit_count:counts.get(key)??0,expires_at:reset}]};
  }
  const body=JSON.parse(req.body),count=counts.get(body.p_key)??0;
  if(count>=body.p_max)return {ok:true,json:async()=>false};
  counts.set(body.p_key,count+1);return {ok:true,json:async()=>true};
 });
 const check=async()=>{
  const capture={};
  const decision=await quota.claimSearchQuota({headers:new Headers({"x-real-ip":"fixture"})},"images",capture);
  return {decision,notice:await capture.pending};
 };
 const shared={scope:"shared-daily",limit:1000,resetAt:reset};
 assert.deepEqual(await check(),{decision:"allowed",notice:shared});
 assert.deepEqual(await check(),{decision:"limited",notice:shared});
 assert.match(imageQuotaMessage(shared,"UTC"),/shared image-search limit of 1,000/);
 assert.match(imageQuotaMessage(shared,"UTC"),/UTC/);
 readable=false;
 assert.deepEqual(await check(),{decision:"limited",notice:{...shared,resetAt:null}});
 assert.match(imageQuotaMessage({...shared,resetAt:null}),/reset time is not available/);
 readable=true;owner="bound-owner";
 const ownerKey="images:owner:"+crypto.createHmac("sha256","fixture-only").update(owner).digest("hex").slice(0,40);
 counts.set(ownerKey,999);
 const personal={scope:"owner-daily",limit:1000,resetAt:reset};
 assert.deepEqual(await check(),{decision:"allowed",notice:personal});
 assert.deepEqual(await check(),{decision:"limited",notice:personal});
 assert.equal(counts.get("images:global"),1000);
 assert.equal(parseImageQuotaNotice({...shared,resetAt:"invalid"}),null);
 assert.equal(parseImageQuotaNotice({...shared,limit:400}),null);
 assert.equal(publishImageQuotaNotice({error:"Generic provider 429"}),null);
 assert.equal(publishImageQuotaNotice({imageQuota:shared},AbortSignal.abort()),null);
 assert.match(publishImageQuotaNotice({imageQuota:shared}),/reset is/);
});
test("holdouts, confirmed timing and accuracy are separated by active policy",()=>{
 const held=opts=>row("a",5,{held_out:true,latency_ms:250,...opts});
 assert.deepEqual(learning.heldOutStats([held({revision:"v1"}),held({score:1}),held({round:"b",revision:"v1",score:2})],"v1"),
  {count:2,accuracy:50,median:250,p95:250});
 assert.deepEqual(learning.heldOutStats([held({})],"v2"),{count:0,accuracy:null,median:null,p95:null});
 assert.equal(learning.liveVisualIntent("black cats").topic,"");
 assert.equal(learning.liveVisualIntent("the topic is red panda").topic,"red panda");
});

test("Home rechecks a cached subject and invalidates pending requests on activation",async()=>{
 let revision="baseline",lookups=0,clears=0,inflight;
 const hook=compile("app/search/useHudHudTopicImages.ts",new Proxy({
  "hudhud-visual-training":visual,
  "hudhud-presentation-topic":presentationTopic,"hudhud-smart-photo-filmstrip":filmstrip,
  "hudhud-image-rank":{rankHudHudImageResults:items=>[...items].reverse()},
  "hudhud-home-sourced-photos":{clearHomeSourcedPhotos:()=>clears++}
 },{get:(object,k)=>object[k]||{}}),async(url,opts)=>{
  if(url.endsWith("?revision=1"))return {ok:true,json:async()=>({revision})};
  lookups++;
  if(url.endsWith("=dog"))return new Promise((resolve,reject)=>{
   inflight=opts.signal;inflight.addEventListener("abort",()=>reject(Error("cancelled")));
  });
  const results=(revision==="baseline"?["a","b"]:["b","a"]).map(imageUrl=>({title:"cat",imageUrl}));
  return {ok:true,json:async()=>({results,visualRevision:revision,preferredUrl:results[0].imageUrl})};
 });
 const first=async()=>(await hook.prefetchHudHudTopicPhotos("cat"))[0];
 assert.equal((await first()).imageUrl,"a");
 assert.equal((await first()).imageUrl,"a");
 assert.equal(lookups,1);
 revision="published";
 const preferred=await first();
 assert.equal(preferred.imageUrl,"b");assert.equal(preferred.preferredVisual,true);
 assert.equal(lookups,2);
 const pending=hook.prefetchHudHudTopicPhotos("dog");
 hook.clearVisualCache();
 assert.equal(inflight.aborted,true);assert.equal(clears,1);
 await assert.rejects(pending,/cancelled/);
});


test("empty live primary lookup recovers once; quota failure does not retry",async()=>{
 const baseDeps={
  "hudhud-visual-training":visual,
  "hudhud-presentation-topic":presentationTopic,"hudhud-smart-photo-filmstrip":filmstrip,
  "hudhud-image-rank":{rankHudHudImageResults:items=>items},
  "hudhud-home-sourced-photos":{clearHomeSourcedPhotos:()=>{}}
 };
 let attempts=0;
 const recovering=compile("app/search/useHudHudTopicImages.ts",new Proxy(baseDeps,{get:(object,k)=>object[k]||{}}),async()=>{
  attempts++;
  return Response.json({results:attempts===1?[]:[{title:"cat",imageUrl:"a"}]});
 });
 const [first,second]=await Promise.all([recovering.prefetchHudHudTopicPhotos("cat"),recovering.prefetchHudHudTopicPhotos("cat")]);
 assert.equal(attempts,2);
 assert.equal(first[0].imageUrl,"a");assert.equal(second[0].imageUrl,"a");
 // Use the real Fetch Response contract: the quota reader clones the error
 // response before reading its JSON, and proxies may return non-JSON errors.
 const notice={scope:"shared-daily",limit:1000,resetAt:"2026-12-14T00:00:00.000Z"};
 const notices=[];
 const noticeDeps={...baseDeps,"hudhud-image-quota-notice":{publishImageQuotaNotice:(payload,signal)=>{
  assert.equal(signal.aborted,false);
  notices.push(payload.imageQuota);
 }}};
 for(const [response,status,expected] of [
  [Response.json({imageQuota:notice},{status:429}),429,[notice]],
  [Response.json({error:"provider busy"},{status:429}),429,[]],
  [new Response("unavailable",{status:503}),503,[]]
 ]){
  let limited=0;notices.length=0;
  const quota=compile("app/search/useHudHudTopicImages.ts",new Proxy(noticeDeps,{get:(object,k)=>object[k]||{}}),async()=>{
   limited++;return response;
  });
  await assert.rejects(quota.prefetchHudHudTopicPhotos("cat"),new RegExp(String(status)));
  assert.equal(limited,1);
  assert.deepEqual(notices,expected);
 }
 // The final allowed response can carry a notice without discarding its image.
 notices.length=0;let finalCalls=0;
 const last=compile("app/search/useHudHudTopicImages.ts",new Proxy(noticeDeps,{get:(object,k)=>object[k]||{}}),async()=>{
  finalCalls++;
  return Response.json({imageQuota:notice,results:[{title:"cat",imageUrl:"a"}]});
 });
 assert.equal((await last.prefetchHudHudTopicPhotos("cat"))[0].imageUrl,"a");
 assert.equal(finalCalls,1);
 assert.deepEqual(notices,[notice]);
});

test("maintenance quota uses the separate provider budget and keeps image safety fail closed",async()=>{
 const calls=[];
 const quota=compile("lib/server/search-api-quota.ts",{"node:crypto":crypto,
  "guest-maintenance.ts":{GUEST_MAINTENANCE:true},
  "maintenance-quota.ts":{maintenanceProviderQuota:async(...args)=>{calls.push(args);return "allowed"}}
 },async()=>{throw Error("Supabase must not be called in maintenance mode")});
 const req={headers:new Headers()};
 assert.equal(await quota.claimSearchQuota(req,"voice"),"allowed");
 assert.equal(calls.length,1);
 assert.equal(calls[0][1],"voice");
 assert.equal(await quota.claimSearchQuota(req,"images"),"unavailable");
 assert.equal(await quota.claimVisionUnit(),"unavailable");
 assert.equal(await quota.claimIntelligenceUnit("verification"),false);
 assert.equal(calls.length,1);
});
