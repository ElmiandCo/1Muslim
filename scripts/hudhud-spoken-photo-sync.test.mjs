import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import {hudHudMediaTestModules} from "./helpers/hudhud-media-test-loader.mjs";
const {spokenPhotos,visualTrack}=hudHudMediaTestModules();
const {hudHudPhotoForSpokenChar,hudHudNextSpokenPhoto,
 hudHudPhotoMatchesSpokenCue,hudHudSpokenCueAtChar}=spokenPhotos;
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const filmstripModule={exports:{}};
new Function("exports",ts.transpileModule(read("app/lib/hudhud-smart-photo-filmstrip.ts"),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(filmstripModule.exports);
const {allocateHudHudBeatPhotos}=filmstripModule.exports;

const photo=(title,id)=>({title,imageUrl:"https://example.com/"+id+".jpg",
 thumbnailUrl:"https://example.com/thumb-"+id+".jpg",
 pageUrl:"https://commons.wikimedia.org/wiki/File:"+id+".jpg",
 source:"Licensed source"});

test("Narration cursor switches only at meaningful exact spoken phrases",()=>{
 const narration="New York, California, and Texas each have distinctive landscapes.";
 const source=[
  photo("New York Giants practice stadium","bad-ny"),
  photo("Statue of Liberty from the ferry","ny"),
  photo("California rolls on a plate","bad-ca"),
  photo("Hollywood Sign above Los Angeles","ca"),
  photo("Texas Instruments microprocessor","bad-tx"),
  photo("Texas state outline map","tx")
 ];
 const cues=visualTrack.hudHudVisualKeywordCues("Explain American states",narration);
 assert.deepEqual(cues.map(c=>c.spoken),["New York","California","Texas"]);
 assert.equal(hudHudSpokenCueAtChar(cues,-1),null);
 assert.equal(hudHudSpokenCueAtChar(cues,0)?.spoken,"New York");
 assert.equal(hudHudPhotoForSpokenChar("Explain American states",narration,0,source)?.photo.imageUrl,
  "https://example.com/ny.jpg");
 assert.equal(hudHudPhotoForSpokenChar("Explain American states",narration,
  narration.indexOf("California")-1,source)?.photo.imageUrl,"https://example.com/ny.jpg");
 assert.equal(hudHudPhotoForSpokenChar("Explain American states",narration,
  narration.indexOf("California"),source)?.photo.imageUrl,"https://example.com/ca.jpg");
 assert.equal(hudHudPhotoForSpokenChar("Explain American states",narration,
  narration.indexOf("and"),source)?.photo.imageUrl,"https://example.com/ca.jpg");
 assert.equal(hudHudPhotoForSpokenChar("Explain American states",narration,
  narration.indexOf("Texas"),source)?.photo.imageUrl,"https://example.com/tx.jpg");
});

test("Preload only the next supported sourced image; never fabricate blank words",()=>{
 const narration="New York, California, and Texas";
 const images=[photo("Hollywood Sign above LA","ca"),photo("Statue of Liberty","ny"),
  photo("Texas state map","tx")];
 const peek=hudHudNextSpokenPhoto("American places",narration,0,images);
 assert.equal(peek?.cue.spoken,"California");
 assert.equal(peek?.photo.title,"Hollywood Sign above LA");
 assert.equal(hudHudNextSpokenPhoto("American places",narration,narration.length,images),null);
 assert.equal(hudHudPhotoForSpokenChar("American places","and because the",8,images),null);
});

test("No pixel inference: metadata must describe the EXACT subject",()=>{
 const animals="Cheetahs outrun hyenas.";
 const images=[photo("Elephant with cheetah and leopard","wrong"),
  photo("Cheetah running in savannah","cheetah"),
  photo("Hyenas in the wild","hyena")];
 const first=hudHudPhotoForSpokenChar("Tell me about wildlife",animals,0,images);
 assert.equal(first?.photo.imageUrl,"https://example.com/cheetah.jpg");
 const second=hudHudPhotoForSpokenChar("Tell me about wildlife",animals,animals.indexOf("hyenas"),images);
 assert.equal(second?.photo.imageUrl,"https://example.com/hyena.jpg");
 const onlyBad=[photo("Elephant wildlife safari","elephant"),photo("California rolls","sushi")];
 assert.equal(hudHudPhotoForSpokenChar("Tell me places","California",0,onlyBad),null);
 const cues=visualTrack.hudHudVisualKeywordCues("Tell me about wildlife",animals);
 assert.ok(cues.every(c=>hudHudPhotoMatchesSpokenCue("Elephant wildlife safari",c)===false));
});

test("Privacy, Qur'an citations and no-image requests do not trigger image changes",()=>{
 const text="New York, California, and Texas.";
 const source=[photo("Statue of Liberty","ny")];
 for(const q of ["No images please","Text-only explanation",
  "Find my private bank account in Texas","Quote a Quran verse about patience"]){
  assert.equal(hudHudPhotoForSpokenChar(q,text,0,source),null,q);
 }
 assert.equal(hudHudPhotoForSpokenChar("Explain US states",text,-1,source),null);
});

test("Both Home and fullscreen use TTS storyboard cursor; no new audio or layout",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const layers=read("app/components/HudHudLayeredPresentation.tsx");
 assert.match(home,/hudHudSpokenCueAtChar\(sceneCues,activeChar\)/);
 assert.match(home,/hudHudAssignSpokenPhotos\(/);
 assert.match(home,/hudHudNextAssignedPhotoSrc\(sceneCues,activeChar/);
 assert.match(home,/activeCue\?\(\(portraitActive&&portrait\)\|\|matchedCuePhoto\)/);
 assert.match(home,/!hasSceneBeats&&!multiKeywordSpeech/);
 assert.match(layers,/hudHudSpokenCueAtChar\(spokenVisualCues,storyboard\?\.activeChar\?\?-1\)/);
 assert.match(layers,/if\(syncedPhoto\?\.src\)offer\(syncedPhoto,"spoken"\)/);
 assert.match(layers,/!showVideo&&!videoPlaying/);
 assert.match(layers,/mediaPlan\.keywordCues\.some\(cue=>hudHudPhotoMatchesSpokenCue/);
 assert.match(layers,/HUDHUD_IMAGE_DISSOLVE_MS=HUDHUD_CINEMATIC_IMAGE_FADE_MS/);
 assert.doesNotMatch(read("app/lib/hudhud-spoken-photo-sync.ts"),/localStorage|SpeechSynthesis|process\.env|fetch\(/);
});


test("Exact public scientists get the right caption, not another person's portrait",()=>{
 const narration="Katherine Johnson calculated space missions. Neil Armstrong flew to the Moon.";
 const photos=[photo("Neil Armstrong archival portrait","neil"),
   photo("Katherine Johnson photograph","katherine"),
   photo("Katherine Johnson and Neil Armstrong collage","collage")];
 const cues=visualTrack.hudHudVisualKeywordCues("Teach me space history",narration);
 assert.deepEqual(cues.map(c=>c.query),["Katherine Johnson","Neil Armstrong"]);
 assert.equal(hudHudPhotoForSpokenChar("Teach me space history",narration,0,photos)?.photo.imageUrl,"https://example.com/katherine.jpg");
 assert.equal(hudHudPhotoForSpokenChar("Teach me space history",narration,narration.indexOf("Neil Armstrong"),photos)?.photo.imageUrl,"https://example.com/neil.jpg");
 assert.equal(hudHudPhotoMatchesSpokenCue("Katherine Johnson and Neil Armstrong collage",cues[0]),false);
});
test("Exact cars cannot be replaced by another maker or model",()=>{
 const narration="Lamborghini Urus is an SUV. Ford Mustang is a coupe. Tesla Model 3 is electric.";
 const cues=visualTrack.hudHudVisualKeywordCues("Compare cars and vehicles",narration);
 assert.deepEqual(cues.map(c=>c.query),["Lamborghini Urus","Ford Mustang","Tesla Model 3"]);
 const photos=[photo("Lamborghini Aventador car","wrong"),
 photo("Lamborghini Urus official photo","urus"),photo("Ford Mustang driving","mustang"),
 photo("Tesla Model Y photo","modely"),photo("Tesla Model 3 photograph","model3")];
 for(let i=0;i<cues.length;i++){
  const match=photos.find(p=>hudHudPhotoMatchesSpokenCue(p.title,cues[i]));
  assert.equal(match?.imageUrl,"https://example.com/"+["urus","mustang","model3"][i]+".jpg");
 }
});
test("Named mountains keep their full source identity",()=>{
 const narration="Mount Fuji is in Japan. Mount Everest is in the Himalayas.";
 const cues=visualTrack.hudHudVisualKeywordCues("Learn iconic mountain geography",narration);
 assert.deepEqual(cues.map(c=>c.query),["Mount Fuji","Mount Everest"]);
 assert.equal(hudHudPhotoMatchesSpokenCue("Mount Everest from Nepal",cues[0]),false);
 assert.equal(hudHudPhotoMatchesSpokenCue("Mount Fuji in Japan",cues[0]),true);
 assert.equal(hudHudPhotoMatchesSpokenCue("Mount Rushmore monument",cues[1]),false);
 assert.equal(hudHudPhotoMatchesSpokenCue("Mount Everest from Nepal",cues[1]),true);
});
test("Privacy, no-image requests, and scripture remain image-free",()=>{
 const answer="Neil Armstrong met Katherine Johnson near Mount Fuji in a Ford Mustang.";
 for(const q of ["My private account and email","Show my child's photo","No images please","Quote a Quran verse about patience"]){
  assert.deepEqual(visualTrack.hudHudVisualKeywordCues(q,answer),[],q);
 }
});

test("Home fallback and lookahead share distinct cross-scene narration assignments",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf("const homeSpokenAssignments="),home.indexOf(" useEffect(()=>{\n  if(!nextCuePhotoSrc)return;"));
 assert.ok(block.includes("const matchedCuePhoto=")&&block.includes("const nextCuePhotoSrc="));
 const evaluate=new Function("useMemo","hudHudAssignSpokenPhotos","hudHudVisualKeywordCues","hudHudNextAssignedPhotoSrc","safeGalleryUrl","scenes","question","sourceImages","activeCue","spokenCueEnabled","sceneCues","activeChar",block+";return {matchedCuePhoto,nextCuePhotoSrc};");
 const q="Explain Muslim family travel";
 const text="1. Halal Food: Bring meals.\n2. Family Bonding: Spend time together.";
 const cues=visualTrack.hudHudVisualKeywordCues(q,text);
 assert.equal(cues.length,2);
 const shared=photo("Family together at halal food picnic","shared");
 const alias={...shared,imageUrl:shared.imageUrl+"?width=800"};
 const food=photo("Halal food meals","food");
 const bonding=photo("Family together outdoors","bonding");
 const run=(pool,index,enabled=true)=>evaluate(fn=>fn(),spokenPhotos.hudHudAssignSpokenPhotos,visualTrack.hudHudVisualKeywordCues,spokenPhotos.hudHudNextAssignedPhotoSrc,x=>x||null,[{narration:text}],q,pool,enabled?cues[index]:null,enabled,cues,cues[index].start);
 assert.equal(run([shared,alias,food],0).matchedCuePhoto?.imageUrl,food.imageUrl);
 assert.equal(run([shared,alias,food],0).nextCuePhotoSrc,shared.imageUrl);
 assert.equal(run([shared,alias,food],1).matchedCuePhoto?.imageUrl,shared.imageUrl);
 assert.equal(run([shared,alias],1).matchedCuePhoto,null);
 assert.equal(run([shared,alias,bonding],0).nextCuePhotoSrc,bonding.imageUrl);
 assert.deepEqual(run([shared,food],0,false),{matchedCuePhoto:null,nextCuePhotoSrc:null});
 assert.ok(home.includes("},[readerSession,line,nextCuePhotoSrc]);"));
});

test("Late Home director callbacks cannot overwrite a newer reply or revisited scene",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const body=home.slice(home.indexOf("const acceptDirectedPhoto=useCallback"),home.indexOf(" const activeDirectedPhoto="));
 const create=new Function("useCallback","line","frameKey","frameScope","liveFrameScope","setDirectedPresentationPhoto",body.replace("photo:StagePhoto|null","photo")+";return acceptDirectedPhoto;");
 const live={current:null};
 let state=null;
 const make=(line,frameKey)=>{const scope={line,frameKey};return {scope,run:create(fn=>fn,line,frameKey,scope,live,fn=>{state=fn(state)})}};
 const a={id:"first"},b={id:"second"};
 const first=make(a,"same"),second=make(b,"same"),other=make(b,"other"),revisit=make(b,"same");
 const fresh={src:"new.jpg"},stale={src:"old.jpg"};
 live.current=first.scope;first.run(stale);
 assert.equal(state.photo,stale);
 live.current=second.scope;second.run(fresh);
 assert.equal(state.photo,fresh);
 first.run(null);assert.equal(state.photo,fresh);
 first.run(stale);assert.equal(state.photo,fresh);
 live.current=other.scope;other.run(stale);
 live.current=revisit.scope;revisit.run(fresh);
 second.run(stale);assert.equal(state.photo,fresh);
 live.current=null;revisit.run(null);assert.equal(state.photo,fresh);
 assert.match(home,/if\(!line\|\|!src\|\|currentFrame.current!==frameKey\|\|liveFrameScope.current!==frameScope\)return/);
 assert.match(home,/if\(currentFrame.current!==frameKey\|\|liveFrameScope.current!==frameScope\|\|!hasReply\)return/);
 assert.match(home,/if\(!img.isConnected\|\|currentFrame.current!==frameKey\|\|liveFrameScope.current!==frameScope\|\|liveEarlyPhotoScope.current!==earlyPhotoScope\)return/);
});


test("Home hides a previously stored director selection before a revisited frame publishes",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const body=home.slice(home.indexOf("const acceptDirectedPhoto=useCallback"),home.indexOf(" const activeDirectedPhoto="));
 const create=new Function("useCallback","line","frameKey","frameScope","liveFrameScope","setDirectedPresentationPhoto",body.replace("photo:StagePhoto|null","photo")+";return acceptDirectedPhoto;");
 const expression=home.slice(home.indexOf("const activeDirectedPhoto="),home.indexOf(" const paintedHomePhoto="));
 const visible=new Function("directedPresentationPhoto","line","frameKey","frameScope",expression+"return activeDirectedPhoto;");
 const live={current:null};let state=null;
 const line={id:"answer"},frameKey="same";
 const original={line,frameKey},revisit={line,frameKey},other={line,frameKey:"other"};
 const fresh={src:"https://example.org/photo.jpg"};
 const run=scope=>create(fn=>fn,line,scope.frameKey,scope,live,fn=>{state=fn(state)});
 live.current=original;run(original)(fresh);
 assert.equal(visible(state,line,frameKey,original),fresh);
 assert.equal(visible(state,line,other.frameKey,other),null);
 assert.equal(visible(state,line,frameKey,revisit),null);
 live.current=revisit;run(revisit)(fresh);
 assert.equal(visible(state,line,frameKey,revisit),fresh);
 assert.equal(visible(state,line,frameKey,original),null);
});


test("Manual Home photo choices cannot resurrect after a frame revisit and use current approved metadata",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const expression=home.slice(home.indexOf("const manualPhoto="),home.indexOf(" // The current beat may temporarily"));
 const evaluate=new Function("promotedPhoto","frameScope","frameKey","sourceImages",expression+"return manualPhoto;");
 const line={id:"answer"},frameKey="same";
 const first={line,frameKey},revisit={line,frameKey},other={line:{id:"new"},frameKey};
 const photo={imageUrl:"https://example.org/photo.jpg",title:"old caption"};
 const current={...photo,title:"current approved caption"};
 const retained={frameKey,photo,scope:first,src:photo.imageUrl};
 const cases=[
 [retained,first,[photo],photo],
 [retained,revisit,[photo],null],
 [retained,other,[photo],null],
 [retained,first,[],null],
 [retained,first,[current],current],
 [null,first,[photo],null],
 ];

 for(const [state,scope,pool,expected] of cases)assert.equal(evaluate(state,scope,frameKey,pool),expected);
 assert.ok(home.includes("setPromotedPhoto({scope:frameScope,src:sourceImages[next].imageUrl})"));
 assert.ok(home.includes("setPromotedPhoto({scope:frameScope,src:photo.imageUrl})"));
});


test("Home preferred and Africa fallback lanes revalidate current source metadata and reject resized duplicates",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const checks=(()=>{
 const block=home.slice(home.indexOf("const scenePhotos=useMemo"),home.indexOf(" // First-party TTS/storyboard tracks"));
 const evaluate=new Function("useMemo","scenes","question","sourceImages","visualPlan","africa","hudHudPhotoIsRelevant","selectHudHudNarratedPhoto","hudHudPhotoAssetKey","allocateHudHudBeatPhotos",block.replaceAll("new Set<string>()","new Set()").replaceAll("(item:(typeof sourceImages)[number])","(item)").replace("(pool:typeof sourceImages)","(pool)")+";return scenePhotos;");
 // Isolate the two bypass lanes with deterministic dependency doubles.
 const assetKey=raw=>raw.replace(/\?width=800$/,"");
 const a=photo("prayer","prayer"),alias={...a,imageUrl:a.imageUrl+"?width=800"},b=photo("food","food");
 const corrected={...a,title:"food"};
 const scene=(image,narration)=>({kind:"image",image,narration});
 const run=(scenes,pool,africa=false,plan=[])=>evaluate(fn=>fn(),scenes,"family travel",pool,plan,africa,(title,q,beat)=>title===beat,()=>null,assetKey,(choices)=>allocateHudHudBeatPhotos(choices,assetKey));
 return [
 [run([scene(a,"prayer"),scene(alias,"prayer")],[a,alias])[1],null],
 [run([scene(a,"prayer")],[corrected])[0],null],
 [run([scene(a,"food")],[corrected])[0],corrected],
 [run([scene(a,"prayer")],[a])[0],a],
 [run([scene(a,"prayer"),scene(b,"food")],[a,b])[1],b],
 [run([scene(a,"prayer"),{kind:"text",narration:"food"}],[a,alias,b],true,[alias,b])[1],b],
 [run([{kind:"text",narration:"food"}],[a],true,[a])[0],null],
 ];
 })();
 for(const [actual,expected] of checks)assert.equal(actual,expected);
});

test("Home overview and decoded early photo cannot bypass the current narrated subject",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const start=home.includes("const overviewPhoto=")?"const overviewPhoto=":"const plannedPhoto=";
 const planBlock=home.slice(home.indexOf(start),home.indexOf(" const [pinned,setPinned]"));
 const plan=new Function("africa","visualPlan","primarySlot","scene","line","question","beatSubject","hudHudPhotoIsRelevant",planBlock+";return plannedPhoto;");
 const holdBlock=home.slice(home.indexOf("const heldEarlyPhoto="),home.indexOf(" const currentPhoto="));
 const hold=new Function("hasReply","preparing","privateConversation","noWebPhotos","requestedVerseKey","directionMode","pinned","manualPhoto","galleryPage","readerSession","decodedEarlyPhoto","earlyPhotoScope","sourceImages","safeGalleryUrl","activeCue","hudHudPhotoMatchesSpokenCue","exactBeat","matchesContext","scene","line","question","beatSubject","hudHudPhotoIsRelevant",holdBlock+";return heldEarlyPhoto;");
 const car=photo("Family car","car"),food=photo("Halal meals","food");
 const scene={narration:"Halal meals"},q="Family road trip in Africa",beat={caption:/halal meals/i};
 const relevant=(title,question,passage)=>title===passage;
 const p=(item,sceneArg=scene,line={})=>plan(true,[item],0,sceneArg,line,q,beat,relevant);
 const scope={};
 const h=(item,sceneArg=scene,line={},cue=null)=>hold(true,false,false,false,false,false,false,false,0,"session",{scope,src:item.imageUrl},scope,[item],x=>x,cue,(title,c)=>title===c.query,null,()=>true,sceneArg,line,q,beat,relevant);
 const cases=[
  [p(car),null],[p(food),food],[p(car,null),car],[p(car,scene,{homeVisual:"photo"}),car],
  [h(car),null],[h(food),food],[h(car,null),car],[h(car,scene,{homeVisual:"photo"}),car],
  [h(car,scene,{}, {query:"Family car"}),car],[h(car,scene,{}, {query:"Halal meals"}),null],
 ];
 for(const [actual,expected] of cases)assert.equal(actual,expected);
});


test("Explicit dash and wrapped colon headings own their narration windows",()=>{
 const source=read("app/lib/hudhud-visual-keyword-timeline.ts");
 const {publicTopics}=hudHudMediaTestModules();
 const windows=new Function("HUDHUD_PUBLIC_PHOTO_TOPICS",source.slice(source.indexOf("function hudHudPublicHeadingWindows"),source.indexOf("/** Select meaningful")).replace("source:string,openBeats:readonly HudHudKeywordCue[]=[]","source,openBeats=[]").replace("open!.query","open.query")+";return hudHudPublicHeadingWindows;")(publicTopics.HUDHUD_PUBLIC_PHOTO_TOPICS);
 for(const [narration,needle,expected] of [["2. **Planning Salah** — park the family car.\nHalal Food: meals.","family car","Muslim salah prayer mosque"],["Halal Food: Pack meals.\nKeep the family car cool.\nFamily Bonding: Play together.","family car","halal food meals picnic"],["**Entertainment & Learning** – bring books on the family road trip.\n**Family Bonding** — talk together.","family road trip","family children educational activities books games"],["**Family Bonding** — take a break.\n**Halal Food** — eat together.","Halal Food","halal food meals picnic"],["Planning Salah: Park safely.\n\nFamily car choices are different.","Family car",null],["Cats and dogs: a comparison.","dogs",null],["**Cats**: Learn about cats.\nDogs are a comparison.\n**Dogs**: A new subject.","Dogs are","domestic cat animal"],["An incidental sentence — cats and dogs.","cats",null]]){
  const at=narration.indexOf(needle);
  assert.equal(windows(narration).find(w=>at>=w.start&&at<w.end)?.query??null,expected,needle);
 }
});


test("Home context-only fallback cannot choose unrelated first source during narration",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf("const matchingBeat="),home.indexOf(" // Revalidate the actual decoded early URL"));
 const run=new Function("exactBeat","extraPhoto","matchedCuePhoto","sourceImages","matchesContext","scene","line","hudHudPhotoIsRelevant","question","beatSubject",block+";return matchingBeat;");
 const car=photo("Sports car","car"),meal=photo("Halal meals","meal"),prayer=photo("Muslim prayer","prayer");
 const relevant=(title,q,passage)=>title===passage;
 const cases=[
  [meal,[car,meal],null,null,{narration:"Halal meals"},{},{caption:/halal/i}],
  [null,[car],null,null,{narration:"Halal meals"},{},{caption:/halal/i}],
  [prayer,[car,prayer],car,null,{narration:"Muslim prayer"},{},{caption:/prayer/i}],
  [car,[car,meal],null,null,{narration:"Halal meals"},{homeVisual:"photo"},{caption:/halal/i}],
  [car,[car],null,null,null,{},null],
  [meal,[car,meal],null,car,{narration:"Halal meals"},{},null],
 ];
 for(const [expected,pool,extra,matched,scene,line,beat] of cases)
  assert.equal(run("generic",extra,matched,pool,()=>true,scene,line,relevant,"family road trip",beat)??null,expected);
});


test("Home allocates unused segment photos beyond the overview plan and never re-reserves a resized asset",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf("const scenePhotos=useMemo"),home.indexOf(" // First-party TTS/storyboard tracks"));
 const evaluate=new Function("useMemo","scenes","question","sourceImages","visualPlan","africa","hudHudPhotoIsRelevant","selectHudHudNarratedPhoto","hudHudPhotoAssetKey","allocateHudHudBeatPhotos",block.replaceAll("new Set<string>()","new Set()").replaceAll("(item:(typeof sourceImages)[number])","(item)").replace("(pool:typeof sourceImages)","(pool)")+";return scenePhotos;");
 const assetKey=raw=>raw.replace(/\?width=800$/,"");
 const mk=(id,title)=>({imageUrl:"https://example.org/"+id+".jpg",pageUrl:"https://example.org/source",title});
 const a=mk("a","prayer"),alias={...a,imageUrl:a.imageUrl+"?width=800"},b=mk("b","prayer");
 const rest=Array.from({length:7},(_,i)=>mk("later"+i,"beat"+i));
 const scene=narration=>({kind:"text",narration});
 const pick=(pool,beat,q,used=new Set())=>{const eligible=pool.filter(x=>x.title===beat);return eligible.find(x=>!Array.from(used,assetKey).includes(assetKey(x.imageUrl)))||eligible[0]||null};
 const cases=[
  [[scene("prayer"),scene("prayer")],[a,alias,b],[a,alias],false,[a,b]],
  [[scene("prayer"),scene("prayer")],[a,alias],[a,alias],false,[a,null]],
  [rest.map(x=>scene(x.title)),rest,rest.slice(0,5),false,rest],
  [[scene("prayer"),scene("prayer")],[a,alias],[a,alias],true,[a,null]],
  [[scene("prayer"),scene("food")],[a],[a],false,[a,null]]
 ];
 for(const [scenes,pool,plan,africa,want] of cases)assert.deepEqual(evaluate(f=>f(),scenes,"family trip",pool,plan,africa,(title,q,beat)=>title===beat,pick,assetKey,(choices)=>allocateHudHudBeatPhotos(choices,assetKey)),want);
});


test("Home pool keeps segment evidence and normalizes viable renditions before asset reservation",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf(" const sourceImages=useMemo"),home.indexOf(" // Each slide has its own"));
 const run=new Function("useMemo","line","topicImages","question","scenes","keywordCues","requestedVerseKey","failedUrls","noWebPhotos","blockedByOwner","spaceDiscovery","compound","africa","safeGalleryUrl","hudHudPhotoAssetKey","hudHudPhotoPoolIdentity","hudHudConversationNeedsNoWebPhotos","topicalTitle","hudHudHeelEvidence","historicalImageEvidence","hudHudFamilyPhotoMetadataAllowed","hudHudPhotoIsSuitableDisplayFormat","hudHudPhotoIsRelevant","hudHudPhotoMatchesSpokenCue","hudHudBroadSpaceCaptionMatches","visualEvidence",block.replaceAll("new Set<string>()","new Set()")+";return sourceImages;");
 const mk=(id,title)=>({title,imageUrl:"https://example.org/"+id+".jpg",thumbnailUrl:"https://example.org/thumb-"+id+".jpg",pageUrl:"https://example.org/source",source:"Licensed"});
 const a=mk("a","prayer"),b=mk("b","meal"),alias={...a,imageUrl:a.imageUrl+"?width=800"},caption={...a,title:"meal"};
 const invalid={...b,imageUrl:"http://invalid.test/image"};
 const safe=url=>typeof url==="string"&&url.startsWith("https://")?url:null;
 const key=url=>url.replace(/\?width=800$/,"");
 const yes=()=>true;
 const evaluate=(pool,failed=[],rejected=[])=>run(f=>f(),{images:pool},[],"family trip",[],[],null,failed,false,rejected,false,null,false,safe,key,filmstripModule.exports.hudHudPhotoPoolIdentity,()=>false,yes,yes,yes,yes,yes,yes,yes,yes,yes);
 const view=items=>items.map(x=>[x.title,x.imageUrl]);
 const file="https://commons.wikimedia.org/wiki/File:Original.jpg";
 const original={...a,pageUrl:file},mirror={...b,pageUrl:file};
 const unrelated={...mk("c","family"),pageUrl:"https://commons.wikimedia.org/wiki/File:Other.jpg"};
 const direct="https://upload.wikimedia.org/wikipedia/commons/a/ab/Original.jpg";
 const cases=[
  [[original,mirror,unrelated],[],[original.imageUrl],[unrelated]],
  [[original,mirror,unrelated],[],[original.thumbnailUrl],[unrelated]],
  [[mirror,unrelated],[],[direct],[unrelated]],
  [[original,mirror], [original.imageUrl],[],[{...original,imageUrl:original.thumbnailUrl},mirror]],
  [[a,b],[],[a.imageUrl],[b]],
  [[a,caption],[],[],[a,caption]],
  [[a,alias],[],[],[a]],
  [[invalid],[],[],[{...invalid,imageUrl:invalid.thumbnailUrl}]],
  [[a,b],[a.imageUrl],[],[{...a,imageUrl:a.thumbnailUrl},b]],
  [[alias,b],[],[a.imageUrl],[b]],
  [[a],[a.imageUrl,a.thumbnailUrl],[],[]],
  [[a,caption],[a.imageUrl],[],[{...a,imageUrl:a.thumbnailUrl},{...caption,imageUrl:caption.thumbnailUrl}]]
 ];
 for(const [pool,failed,rejected,expected] of cases)
  assert.deepEqual(view(evaluate(pool,failed,rejected)),view(expected));
});


test("Home reserves the only specific photo for its later beat instead of a broad earlier beat",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf("const scenePhotos=useMemo"),home.indexOf(" // First-party TTS/storyboard tracks"));
 const evaluate=new Function("useMemo","scenes","question","sourceImages","visualPlan","africa","hudHudPhotoIsRelevant","selectHudHudNarratedPhoto","hudHudPhotoAssetKey","allocateHudHudBeatPhotos",block.replaceAll("new Set<string>()","new Set()").replaceAll("(item:(typeof sourceImages)[number])","(item)").replace("(pool:typeof sourceImages)","(pool)")+";return scenePhotos;");
 const key=raw=>raw.replace(/\?width=800$/,"");
 const a=photo("family prayer","a"),b=photo("family car","b"),food=photo("halal meal","c"),alias={...a,imageUrl:a.imageUrl+"?width=800"},bad={...a,title:"sports car"};
 const scene=narration=>({kind:"text",narration});
 const relevant=(title,q,beat)=>beat==="family"?title.startsWith("family"):beat==="prayer"?title==="family prayer":beat==="meal"?title==="halal meal":false;
 const pick=(pool,beat,q)=>pool.find(p=>relevant(p.title,q,beat))??null;
 for(const [scenes,pool,plan,want] of [
  [[scene("family"),scene("prayer")],[a,b],[a,b],[b,a]],
  [[scene("family"),scene("prayer"),scene("meal")],[a,alias,b,food],[a,alias,b],[b,a,food]],
  [[scene("prayer"),scene("prayer")],[a,alias],[a,alias],[a,null]],
  [[{kind:"image",image:a,narration:"prayer"}],[bad,a],[],[a]],
  [[scene("prayer"),scene("meal")],[a,food],[a],[a,food]],
  [[scene("prayer"),scene("meal")],[a],[a],[a,null]]
 ]){
  assert.deepEqual(evaluate(f=>f(),scenes,"family trip",pool,plan,false,relevant,pick,key,
   choices=>allocateHudHudBeatPhotos(choices,key)),want);
 }
});

test("Family travel activity headings outrank a car model mentioned only in the body",()=>{
 const {relevance}=hudHudMediaTestModules();
 const q="What about Muslim family road trip car?";
 const car="Toyota Supra car";
 for(const [heading,caption] of [
  ["Planning Salah","Muslim prayer in a mosque"],
  ["Halal Food","Halal food meals picnic"],
  ["Entertainment & Learning","Children reading educational books"],
  ["Family Bonding","Family together outdoors"]
 ]){
  const beat="1. "+heading+": On your Toyota Supra journey, plan ahead.";
  assert.equal(relevance.hudHudPhotoIsRelevant(caption,q,beat),true,heading);
  assert.equal(relevance.hudHudPhotoIsRelevant(car,q,beat),false,heading);
 }
 assert.equal(relevance.hudHudPhotoIsRelevant(car,"Compare cars","1. Toyota Supra: A sports car."),true);
 assert.equal(relevance.hudHudPhotoIsRelevant("Ford Mustang car","Compare cars","1. Toyota Supra: A sports car."),false);
});

test("Incidental landmarks do not hijack explicit family activity narration scenes",()=>{
 const q="What about Muslim family road trip car?";
 for(const [narration,expected] of [
  [
    "1. **Planning Salah**: Plan prayer near the Empire State Building.\n2. **Halal Food**: Eat near Rockefeller Center.",
    [
      "Muslim salah prayer mosque",
      "halal food meals picnic"
    ]
  ],
  [
    "**Entertainment & Learning** — read about the Empire State Building.\n**Family Bonding** — talk together near Rockefeller Center.",
    [
      "family children educational activities books games",
      "family bonding together outdoor picnic activities"
    ]
  ],
  [
    "**Planning Salah**: Plan ahead.\nVisit the Empire State Building before leaving.\n**Family Bonding**: Enjoy time together.",
    [
      "Muslim salah prayer mosque",
      "family bonding together outdoor picnic activities"
    ]
  ],
  [
    "Empire State Building and Rockefeller Center",
    [
      "Empire State Building",
      "Rockefeller Center"
    ]
  ],
  [
    "**Planning Salah**: Plan ahead.\n\n**Empire State Building**: Explore the tower.",
    [
      "Muslim salah prayer mosque",
      "Empire State Building"
    ]
  ]
]){
  const cues=visualTrack.hudHudVisualKeywordCues(q,narration);
  assert.deepEqual([...new Set(cues.map(cue=>cue.query))],expected,narration);
 }
});

test("Discarded incidental vehicle mentions do not consume later exact spoken model cues",()=>{
 const question="What about Muslim family road trip car?";
 for(const [first,model] of [
  ["Planning Salah","Toyota Supra"],
  ["Halal Food","Ford Mustang"],
  ["Entertainment & Learning","Tesla Model 3"],
  ["Family Bonding","Honda Civic"]
 ]){
  const narration="**"+first+"**: Plan ahead while traveling in a "+model+".\n**"+model+"**: Here is the vehicle.";
  const firstMention=narration.indexOf(model), headingMention=narration.lastIndexOf(model);
  const cues=visualTrack.hudHudVisualKeywordCues(question,narration);
  assert.ok(cues.some(cue=>cue.query===model&&cue.start===headingMention),narration);
  assert.ok(!cues.some(cue=>cue.kind==="vehicle"&&cue.start===firstMention),narration);
 }
});


test("Incidental landmarks cannot exhaust the later explicit scene's bounded lookup budget",()=>{
 const incidental=["Rockefeller Center","Empire State Building","One World Trade Center","Chrysler Building","Flatiron Building","Brooklyn Bridge","Manhattan Bridge","Times Square","Central Park","Grand Central Terminal","New York Public Library","Madison Square Garden","Washington Square Arch","The High Line","Statue of Liberty","Eiffel Tower","Golden Gate Bridge","Grand Canyon","Mount Everest","Niagara Falls"];
 for(const [heading,subject] of [["Planning Salah","Taj Mahal"],["Halal Food","Big Ben"],["Family Bonding","Machu Picchu"]]){
  const narration="**"+heading+"**: Plan around "+incidental.join(", ")+".\n**"+subject+"**: Explore this landmark.";
  const cues=visualTrack.hudHudVisualKeywordCues("What about Muslim family road trip car?",narration);
  assert.ok(cues.some(cue=>cue.kind==="landmark"&&cue.query===subject&&cue.start===narration.lastIndexOf(subject)),narration);
  assert.ok(!cues.some(cue=>cue.kind==="landmark"&&cue.start<narration.lastIndexOf(subject)),narration);
 }
 const plain=visualTrack.hudHudVisualKeywordCues("Explain famous landmarks","Taj Mahal and Big Ben");
 assert.deepEqual(plain.filter(cue=>cue.kind==="landmark").map(cue=>cue.query),["Taj Mahal","Big Ben"]);
});


test("Commons File aliases cannot fill independent narration slots or opening coverage",()=>{
 const salah={start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"};
 const halal={start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"};
 const cues=[salah,halal];
 const prayer=photo("Muslim prayer in a mosque","prayer");
 const same=(title,id)=>({...photo(title,id),pageUrl:prayer.pageUrl});
 const alias=same("Halal food picnic","different-host-rendition");
 const extraPrayer=[same(prayer.title,"small-rendition"),same(prayer.title,"large-rendition")];
 const meal=photo("Halal meals at a picnic","meal");
 const key=raw=>raw.replace(/\?width=800$/,"");
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered([prayer,...extraPrayer],salah.query,key,cues),false);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias],key).size,1);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias,meal],key);
 assert.equal(assigned.get(salah.query.toLowerCase()),prayer);
 assert.equal(assigned.get(halal.query.toLowerCase()),meal);
 assert.deepEqual(spokenPhotos.hudHudReserveSpokenPhotos([prayer,alias,meal],cues,5,key),[prayer,meal]);
 const noPage={...prayer,pageUrl:undefined};
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[noPage,prayer,alias],key).size,1);
 const article="https://example.com/article";
 const ordinary=[{...prayer,pageUrl:article},{...meal,pageUrl:article}];
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,ordinary,key).size,2);
 assert.equal(spokenPhotos.hudHudSharedOpeningCovered([prayer,photo(prayer.title,"other"),photo(prayer.title,"third")],salah.query,key,cues),true);
});

test("Commons file page spelling variants share one original across spoken subjects",()=>{
 const salah={start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"};
 const halal={start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"};
 const prayer={...photo("Muslim prayer in a mosque","prayer-spelling"),pageUrl:"https://commons.wikimedia.org/wiki/File:Prayer%20Mat.jpg#file"};
 const alias={...photo("Halal food picnic","meal-spelling"),pageUrl:"https://commons.wikimedia.org/wiki/File:prayer_Mat.jpg?uselang=en"};
 const meal={...photo("Halal food picnic","real-meal"),pageUrl:"https://commons.wikimedia.org/wiki/File:Prayer_mat.jpg"};
 const identity=filmstripModule.exports.hudHudCommonsFileIdentity;
 assert.equal(identity(prayer.pageUrl),identity(alias.pageUrl));
 assert.notEqual(identity(prayer.pageUrl),identity(meal.pageUrl));
 assert.equal(identity("https://commons.wikimedia.org/wiki/Prayer"),null);
 assert.equal(identity("https://commons.wikimedia.org.evil.test/wiki/File:Prayer_Mat.jpg"),null);
 assert.equal(identity("https://commons.wikimedia.org/wiki/File:%ZZ"),null);
 assert.equal(filmstripModule.exports.hudHudProviderPhotoAssetKey(prayer),filmstripModule.exports.hudHudProviderPhotoAssetKey(alias));
 const cues=[salah,halal];
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias]).size,1);
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias,meal]);
 assert.equal(assigned.get(salah.query.toLowerCase()),prayer);
 assert.equal(assigned.get(halal.query.toLowerCase()),meal);
});

test("Provider pools join URL and Commons page aliases before reserving narration visuals",()=>{
 const {interleaveHudHudProviderPhotos:interleave,excludeHudHudRankedProviderPhotos:exclude}=filmstripModule.exports;
 const file="https://commons.wikimedia.org/wiki/File:";
 const a={imageUrl:"https://img.example/prayer.jpg?w=300",pageUrl:file+"Prayer.jpg"};
 const b={imageUrl:"https://img.example/prayer.jpg?w=600",pageUrl:"https://example.com/article"};
 const c={imageUrl:"https://other.example/prayer.jpg",pageUrl:file+"Prayer.jpg"};
 const d={imageUrl:"https://other.example/prayer.jpg?w=600",pageUrl:file+"Another_name.jpg"};
 const e={imageUrl:"https://third.example/prayer.jpg",pageUrl:file+"Another_name.jpg"};
 const meal={imageUrl:"https://img.example/meal.jpg",pageUrl:"https://example.com/article"};
 const learning={imageUrl:"https://img.example/learning.jpg",pageUrl:"https://example.com/article"};
 assert.deepEqual(interleave([[a,meal],[b,learning]]),[a,meal,learning]);
 assert.deepEqual(interleave([[a,c,e],[b,d,meal]]),[a,meal]);
 assert.deepEqual(exclude([b,c,d,e,meal],[a]),[meal]);
 assert.deepEqual(interleave([[a,c,meal]],x=>x!==a),[c,meal]);
 assert.deepEqual(interleave([[a,b,meal,learning]],x=>x!==a),[b,meal,learning]);
 assert.deepEqual(interleave([[meal,learning]]),[meal,learning]);
 assert.deepEqual(exclude([meal,learning],[a]),[meal,learning]);
 assert.equal(interleave([Array.from({length:61},(_,i)=>({imageUrl:"https://img.example/"+i+".jpg",pageUrl:""}))]).length,60);
});

test("Numbered scenes and visual rail reserve originals across Commons URL aliases",()=>{
 const {buildHudHudFilmstrip}=filmstripModule.exports;
 const file="https://commons.wikimedia.org/wiki/File:";
 const prayer={src:"https://img.example/prayer.jpg",title:"Muslim prayer",pageUrl:file+"Prayer.jpg"};
 const alias={src:"https://mirror.example/same-prayer.jpg",title:"Halal meal",pageUrl:file+"Prayer.jpg"};
 const meal={src:"https://img.example/meal.jpg",title:"Halal meal",pageUrl:file+"Meal.jpg"};
 const learning={src:"https://img.example/learning.jpg",title:"Educational books",pageUrl:file+"Learning.jpg"};
 const missingPage={src:prayer.src+"?w=800",title:prayer.title};
 assert.deepEqual(allocateHudHudBeatPhotos([[prayer],[alias]]),[prayer,null]);
 assert.deepEqual(allocateHudHudBeatPhotos([[prayer],[alias,meal],[learning]]),[prayer,meal,learning]);
 assert.deepEqual(allocateHudHudBeatPhotos([[missingPage,prayer],[alias]]),[missingPage,null]);
 assert.deepEqual(buildHudHudFilmstrip([prayer,null,learning],[[],[alias,meal],[]],0).map(x=>x.photo),[meal,learning]);
 assert.deepEqual(buildHudHudFilmstrip([prayer,null],[[],[alias,meal]],0,10,prayer.src).map(x=>x.photo),[meal]);
 const article="https://example.org/travel";
 const distinct=[{...prayer,pageUrl:article},{...meal,pageUrl:article}];
 assert.deepEqual(allocateHudHudBeatPhotos(distinct.map(x=>[x])),distinct);
});

test("Scene rotations and gallery reject a different rendition of another beat's original",()=>{
 const reserve=spokenPhotos.hudHudPhotoReservedForOtherScene;
 const page="https://commons.wikimedia.org/wiki/File:Prayer.jpg";
 const prayer={src:"https://img.example/prayer.jpg",pageUrl:page};
 const alias={src:"https://mirror.example/prayer.jpg",pageUrl:page};
 const meal={src:"https://img.example/meal.jpg",pageUrl:"https://commons.wikimedia.org/wiki/File:Meal.jpg"};
 assert.equal(reserve(alias,[prayer,meal],1),true);
 assert.equal(reserve(alias,[prayer,meal],0),false);
 assert.equal(reserve(meal,[prayer,meal],1),false);
 assert.equal(reserve(prayer.src,[prayer,meal],1),true);
 const article="https://example.org/travel";
 assert.equal(reserve({...alias,pageUrl:article},[{...prayer,pageUrl:article},meal],1),false);
});


test("Compound contender retains original source identity and memo invalidates on metadata changes",()=>{
 const layers=read("app/components/HudHudLayeredPresentation.tsx");
 const statement=layers.split("\n").find(line=>line.includes('if(src)offer({src,title:item.title,source:item.source'));
 const item={title:"Halal meal",source:"Commons",pageUrl:"https://commons.wikimedia.org/wiki/File:Prayer.jpg"};
 let offered;
 new Function("src","item","offer",statement)("https://mirror.example/prayer.jpg",item,(photo,lane)=>{offered={photo,lane}});
 assert.equal(offered.photo.pageUrl,item.pageUrl);
 assert.equal(offered.lane,"scene");
 assert.equal(spokenPhotos.hudHudPhotoReservedForOtherScene(offered.photo,[{src:"https://img.example/prayer.jpg",pageUrl:item.pageUrl},null],1),true);
 assert.ok(layers.includes("automaticPhoto?.pageUrl"));
 assert.ok(layers.includes("syncedPhoto?.pageUrl"));
 assert.ok(layers.includes("line.content,candidate.pageUrl));"));
 assert.ok(layers.includes("line.content,item.pageUrl))return false;"));
});


test("Final Home eligibility retains approved original-asset evidence before spoken reservation",()=>{
 const source=read("app/search/useHudHudTopicImages.ts");
 const start=source.lastIndexOf(" const seen=new Set<string>();");
 const end=source.indexOf(" // Overview/Explore images",start);
 assert.ok(start>=0&&end>start);
 const filter=new Function("combined","safeGalleryUrl","hudHudPhotoAssetKey","sourceEligible",
  "hudHudApprovedPlaceVisual","question","answer",source.slice(start,end).replace("new Set<string>()","new Set()")+"\nreturn eligible;");
 const prayer=photo("Muslim prayer in a mosque","prayer-evidence");
 const article={...prayer,pageUrl:"https://example.com/article"};
 const alias={...photo("Halal food meals picnic","same-prayer-mirror"),pageUrl:prayer.pageUrl};
 const meal=photo("Halal food meals picnic","real-meal-evidence");
 const rejected={...prayer,pageUrl:"https://example.com/rejected"};
 const filtered=filter([article,rejected,prayer,prayer,alias,meal],x=>x,
  filmstripModule.exports.hudHudPhotoAssetKey,()=>true,(_url,_q,_a,page)=>page!==rejected.pageUrl,"family trip","");
 assert.deepEqual(filtered,[article,prayer,alias,meal]);
 const cues=[
  {start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"},
  {start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"}
 ];
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,filtered);
 assert.equal(assigned.get(cues[1].query),filtered[3]);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,filtered.slice(0,3)).size,1);
});


test("Direct Commons uploads and article-linked thumbnails reserve one original across spoken beats",()=>{
 const {hudHudCommonsUploadIdentity,hudHudCommonsFileIdentity,hudHudPhotoPoolIdentity,
  hudHudProviderPhotoAssetKey}=filmstripModule.exports;
 const file="https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg";
 const upload="https://upload.wikimedia.org/wikipedia/commons/a/ab/Prayer_Mat.jpg";
 const thumb="https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Prayer_Mat.jpg/640px-Prayer_Mat.jpg";
 const prayer={...photo("Muslim prayer in a mosque","direct-prayer"),imageUrl:thumb,pageUrl:"https://example.com/article"};
 const alias={...photo("Halal food picnic","proxy-prayer"),pageUrl:file};
 const meal=photo("Halal food picnic","real-direct-meal");
 assert.equal(hudHudCommonsUploadIdentity(upload),hudHudCommonsFileIdentity(file));
 assert.equal(hudHudCommonsUploadIdentity(thumb),hudHudCommonsFileIdentity(file));
 assert.equal(hudHudProviderPhotoAssetKey(prayer),hudHudCommonsFileIdentity(file));
 const id=hudHudPhotoPoolIdentity([prayer,alias,meal]);
 assert.equal(id(prayer),id(alias));
 assert.notEqual(id(prayer),id(meal));
 const cues=[{start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"},
  {start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"}];
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias]).size,1);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,alias,meal]).get(cues[1].query),meal);
 for(const invalid of [upload.replace("upload.wikimedia.org","upload.wikimedia.org.example.com"),
  upload.replace("/commons/","/en/"),upload.replace("https:","http:"),
  upload.replace("https://","https://user@"),"https://example.com/Prayer_Mat.jpg"]){
  assert.equal(hudHudCommonsUploadIdentity(invalid),null);
 }
 assert.notEqual(hudHudCommonsUploadIdentity(upload.replace("Prayer_Mat","Prayer_mat")),
  hudHudCommonsUploadIdentity(upload));
 const mismatched={...prayer,pageUrl:meal.pageUrl};
 const distinct=hudHudPhotoPoolIdentity([mismatched,meal]);
 assert.notEqual(distinct(mismatched),distinct(meal));
});

test("Distinct Commons filenames with numeric suffixes remain distinct narration assets",()=>{
 const {hudHudPhotoAssetKey,hudHudPhotoPoolIdentity}=filmstripModule.exports;
 const root="https://upload.wikimedia.org/wikipedia/commons";
 const prayer={...photo("Muslim prayer in a mosque","prayer-original"),imageUrl:root+"/a/ab/Scene_640.jpg",pageUrl:"https://example.com/article"};
 const meal={...photo("Halal food picnic","meal-original"),imageUrl:root+"/a/ab/Scene.jpg",pageUrl:"https://example.com/another-article"};
 const thumb={...prayer,imageUrl:root+"/thumb/a/ab/Scene_640.jpg/320px-Scene_640.jpg"};
 assert.notEqual(hudHudPhotoAssetKey(prayer.imageUrl),hudHudPhotoAssetKey(meal.imageUrl));
 assert.equal(hudHudPhotoAssetKey(prayer.imageUrl),hudHudPhotoAssetKey(thumb.imageUrl));
 const identity=hudHudPhotoPoolIdentity([prayer,meal,thumb]);
 assert.notEqual(identity(prayer),identity(meal));
 assert.equal(identity(prayer),identity(thumb));
 const cues=[{start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"},
  {start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"}];
 const assigned=spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,thumb,meal]);
 assert.equal(assigned.get(cues[0].query),prayer);
 assert.equal(assigned.get(cues[1].query),meal);
});

test("Home retains original source identity when two narrated scenes receive mirrored Commons photos",()=>{
 const home=read("app/search/SearchHudHudCardStack.tsx");
 const block=home.slice(home.indexOf("const scenePhotos=useMemo"),home.indexOf(" // First-party TTS/storyboard tracks"));
 const evaluate=new Function("useMemo","scenes","question","sourceImages","visualPlan","africa","hudHudPhotoIsRelevant","selectHudHudNarratedPhoto","hudHudPhotoAssetKey","allocateHudHudBeatPhotos",block.replaceAll("new Set<string>()","new Set()").replaceAll("(item:(typeof sourceImages)[number])","(item)").replace("(pool:typeof sourceImages)","(pool)")+";return scenePhotos;");
 const a=photo("family together","shared");
 const mirror={...a,imageUrl:"https://mirror.example/shared.jpg",title:"halal meal"};
 const alternative=photo("family picnic","different");
 const article="https://example.com/gallery";
 const distinctA={...a,pageUrl:article},distinctB={...mirror,pageUrl:article};
 const key=raw=>raw;
 const scene=narration=>({kind:"text",narration});
 const relevant=(title,q,beat)=>beat==="family"?title.startsWith("family"):title==="halal meal";
 const pick=(pool,beat,q)=>pool.find(p=>relevant(p.title,q,beat))??null;
 for(const [pool,want] of [
  [[a,mirror],[a,null]],
  [[a,mirror,alternative],[alternative,mirror]],
  [[distinctA,distinctB],[distinctA,distinctB]]
 ]){
  assert.deepEqual(evaluate(f=>f(),[scene("family"),scene("meal")],"family trip",pool,pool,false,relevant,pick,key,
   choices=>allocateHudHudBeatPhotos(choices,key)),want);
 }
});


test("Commons alternate File page routes cannot duplicate a narrated original",()=>{
 const {hudHudCommonsFileIdentity,hudHudPhotoPoolIdentity}=filmstripModule.exports;
 for(const [url,expected] of [["https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg","https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg"],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer+Mat.jpg","https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg"],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer_Mat.jpg&action=view","https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg"],["https://commons.wikimedia.org/wiki/File%3APrayer%20Mat.jpg","https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg"],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer_mat.jpg","https://commons.wikimedia.org/wiki/File:Prayer_mat.jpg"],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer_Mat.jpg&title=File%3AMeal.jpg",null],["https://commons.wikimedia.org/w/index.php?title=Prayer",null],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer_Mat.jpg&action=edit",null],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer_Mat.jpg&action=view&action=edit",null],["https://commons.wikimedia.org.example.com/w/index.php?title=File%3APrayer_Mat.jpg",null],["https://commons.wikimedia.org/w/index.php?title=File%3APrayer%2520Mat.jpg","https://commons.wikimedia.org/wiki/File:Prayer%2520Mat.jpg"],["https://commons.wikimedia.org/wiki/File:",null]])assert.equal(hudHudCommonsFileIdentity(url),expected,url);
 const prayer={...photo("Muslim prayer in a mosque","route-prayer"),pageUrl:"https://commons.wikimedia.org/wiki/File:Prayer_Mat.jpg"};
 const mirror={...photo("Halal food picnic","route-mirror"),pageUrl:"https://commons.wikimedia.org/w/index.php?title=File%3APrayer+Mat.jpg"};
 const meal=photo("Halal food picnic","route-meal");
 const identity=hudHudPhotoPoolIdentity([prayer,mirror,meal]);
 assert.equal(identity(prayer),identity(mirror));
 assert.notEqual(identity(prayer),identity(meal));
 const cues=[{start:0,end:5,spoken:"Salah",query:"Muslim salah prayer mosque",kind:"topic"},
  {start:10,end:20,spoken:"Halal food",query:"halal food meals picnic",kind:"topic"}];
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,mirror]).size,1);
 assert.equal(spokenPhotos.hudHudAssignSpokenPhotos(cues,[prayer,mirror,meal]).get(cues[1].query),meal);
});


test("Retired visual-generation workers never fetch remaining narration beats",async()=>{
 const source=read("app/search/useHudHudTopicImages.ts");
 const start=source.indexOf(" const worker=async()=>{");
 const end=source.indexOf(" void Promise.all",start);
 assert.ok(start>=0&&end>start);
 const worker=source.slice(start,end);
 const run=new Function("mode",`
  return (async()=>{
   let active=true,generation=3,cursor=0;
   const policyGeneration=3;
   const controller={signal:{aborted:false}};
   const subjects=["family travel","Muslim prayer","halal food","learning"];
   const results=subjects.map(()=>[]);
   const requested=[],published=[];
   const sourcePhotos=async(subject)=>{
    requested.push(subject);
    if(requested.length===1){
     if(mode==="release"||mode==="release-error")generation++;
     if(mode==="abort")controller.signal.aborted=true;
     if(mode==="unmount")active=false;
     if(mode==="release-error"||mode==="provider-error")throw Error("fixture failure");
    }
    return [{title:subject}];
   };
   const question="family road trip",heelQueries=[],facets=[],decision={keywordCues:[]};
   const africaRequest=()=>false,sharedOpeningCovered=false;
   const hudHudVisualFacetForSubject=()=>null,hudHudLookupPhotoMatches=()=>true;
   const publish=()=>{if(active&&!controller.signal.aborted&&generation===policyGeneration)published.push(results.flat().length)};
   ${worker}
   await worker();
   return {requested,published};
  })();
 `);
 for(const mode of ["release","release-error","abort","unmount"]){
  const result=await run(mode);
  assert.deepEqual(result.requested,["family travel"],mode);
  assert.deepEqual(result.published,[],mode);
 }
 const normal=await run("normal");
 assert.deepEqual(normal.requested,["family travel","Muslim prayer","halal food","learning"]);
 assert.deepEqual(normal.published,[1,2,3,4]);
 const recover=await run("provider-error");
 assert.deepEqual(recover.requested,normal.requested);
 assert.deepEqual(recover.published,[0,1,2,3]);
});
