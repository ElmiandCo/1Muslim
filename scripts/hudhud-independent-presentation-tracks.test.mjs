import test from "node:test";
import assert from "node:assert/strict";
import {hudHudIndependentVisualTrack,hudHudNarrationSections} from "../app/lib/hudhud-independent-presentation-tracks.ts";
test("five numbered text passages do not become five visual assets",()=>{
 const scenes=Array.from({length:5},(_,i)=>({kind:"passage",narration:"Point "+i}));
 const entries=scenes.map((s,sceneIndex)=>({kind:"passage",sceneIndex,src:null,title:s.narration}));
 assert.deepEqual(hudHudIndependentVisualTrack(entries,scenes,"Actual answer").map(x=>x.kind),["text"]);
 const photo=(sceneIndex,src)=>({kind:"image",sceneIndex,src,title:"Sourced photograph"});
 const images=[photo(0,"https://images.example.org/a.jpg"),photo(0,"https://images.example.org/b.jpg"),photo(1,"https://images.example.org/a.jpg?width=600"),photo(2,"https://images.example.org/c.jpg"),photo(3,"javascript:alert(1)")];
 const track=hudHudIndependentVisualTrack([...entries,...images],scenes,"Actual answer");
 assert.deepEqual(track.map(x=>x.kind),["photo","photo","photo","text"]);
 assert.deepEqual(track.map(x=>x.sceneIndex),[0,0,2,0]);
});
test("result cards represent returned safe destinations, not imaginary connector execution",()=>{
 const scenes=[{kind:"results",narration:"Results",matches:[{kind:"app",id:"a",title:"Quran",href:"/quran"},{kind:"web",id:"b",title:"Source",href:"https://example.org/item"},{kind:"connector",id:"c",title:"Unsafe",href:"javascript:alert(1)"}]}];
 assert.deepEqual(hudHudIndependentVisualTrack([],scenes,"").map(x=>x.kind),["app","result"]);
});
test("all explanation text, including unscripted gaps, stays in source order",()=>{
 const answer="Intro.\n1. First point.\nExtra detail.\n2. Second point.\nConclusion.";
 const first="1. First point.",second="2. Second point.";
 const part=text=>({kind:"passage",narration:text,range:{start:answer.indexOf(text),end:answer.indexOf(text)+text.length}});
 const scenes=[{kind:"image",narration:"Opening"},part(first),part(second)];
 const sections=hudHudNarrationSections(answer,scenes);
 assert.equal(sections.map(x=>x.text).join(""),answer);
 assert.deepEqual(sections.map(x=>x.sceneIndex),[1,2]);
 assert.equal(sections[0].spokenStart,answer.indexOf(first));
 assert.equal(sections[1].spokenEnd,answer.indexOf(second)+second.length);
 assert.equal(hudHudNarrationSections(answer,[{kind:"answer",narration:"not in source"}])[0].sceneIndex,-1);
});

// Owner regression: review detaches until the reader chooses Follow. A selected
// paragraph still seeks the existing scene instead of generating again.
test("narration rejoin eases for two seconds; normal follow advances in one-second batches",async()=>{
 const {readFileSync}=await import("node:fs");
 const ui=readFileSync(new URL("../app/search/HudHudPresentationTracks.tsx",import.meta.url),"utf8");
 assert.ok(ui.includes("duration=rejoining?2000:1000"));
 assert.ok(ui.includes("Math.abs(target-row.scrollTop)<lineHeight*2"));
 assert.ok(ui.includes("cancelMotion();onFollowingChange(false);onReview?.()"));
 assert.ok(ui.includes("cancelMotion();onFollowingChange(true);onReview?.();onPlay(index)"));
 assert.ok(ui.includes('matchMedia("(prefers-reduced-motion: reduce)")'));
 assert.ok(!ui.includes("Following HudHud"));
 assert.match(ui,/onClick=\{\(\)=>\{if\(!window\.getSelection\(\)\?\.toString\(\)\)playSection\(section\.sceneIndex\)\}\}/);
});

test("layered incoming images remain concealed until ready, including reduced motion and slow displays",async()=>{
 const {readFileSync}=await import("node:fs");
 const css=readFileSync(new URL("../app/components/hudhud-layered-presentation.css",import.meta.url),"utf8");
 assert.match(css,/\.hldPhotoCrossfade \.hldPhotoCurrent\[data-ready="true"\]\{opacity:1\}/);
 assert.match(css,/\.hldPhotoCrossfade \.hldPhotoCurrent:not\(\[data-ready="true"\]\)\{\s*opacity:0!important;visibility:hidden;transition:none!important;\s*\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\),\(update:slow\)\{\s*\.hldPhotoCrossfade \.hldPhotoCurrent\{transition:none!important\}/);
 assert.doesNotMatch(css,/\.hldPhotoCrossfade \.hldPhotoCurrent\{transition:none!important;opacity:1\}/);
});

test("portrait and repeated URLs never inherit another scene's preloader readiness or retained image",async()=>{
 const {readFileSync}=await import("node:fs");
 const stage=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.match(stage,/const pictureKey=JSON\.stringify\(\[presentationKey,visualIndex,syncedCue\?\.start,portraitMode\]\)/);
 assert.match(stage,/const loadedPhotoSrc=loadedPicture\?\.key===pictureKey\?loadedPicture\.src:""/);
 assert.match(stage,/const previousPicture=previousPictureState\?\.key===pictureKey&&mayRetainPicture\(previousPictureState\.photo\)\?previousPictureState\.photo:null/);
 assert.match(stage,/setLoadedPicture\(\{key:pictureKey,src:photo\.src\}\)/);
 assert.match(stage,/const hasLoadedPicture=Boolean\(photo&&\(loadedPhotoSrc===photo\.src\|\|\s*previousPicture\?\.src\)\)/);
 assert.match(stage,/const shownPhotoSrc=photo&&loadedPhotoSrc===photo\.src\?photo\.src:previousPicture\?\.src/);
 // Exercise the actual render predicates, not a substitute model.
 const start=stage.indexOf("const loadedPhotoSrc=loadedPicture");
 const end=stage.indexOf(" useLayoutEffect",start);
 assert.ok(start>=0&&end>start,"extract only render predicates, not effect hooks");
 const ready=stage.match(/const hasLoadedPicture=Boolean\([^;]+;/)[0];
 const shown=stage.match(/const shownPhotoSrc=[^;]+;/)[0];
 const check=new Function("loadedPicture","previousPictureState","pictureKey","matchesContext","exactBeat","blockedPhotos","photo","privateConversation","syncedCue","hudHudPhotoMatchesSpokenCue","scenes","visualIndex","question","hudHudPhotoIsRelevant",stage.slice(start,end).replace("(candidate:Photo|null|undefined):candidate is Photo","(candidate)")+ready+shown+"return {loadedPhotoSrc,hasLoadedPicture,shownPhotoSrc};");
 const photo={src:"https://example.org/cat.jpg",title:"cat"};
 const old={src:"https://example.org/old.jpg",title:"cat"};
 const run=(loaded,previous,scope="new",blocked=[],beat="cat",options={})=>check(loaded,previous,scope,(title,subject)=>title===subject,beat,new Set(blocked),photo,Boolean(options.private),options.cue,(title,cue)=>title===cue.subject,[{narration:options.narration||"cat"}],0,"question",(title,_question,narration)=>title===narration);
 assert.equal(run({key:"old",src:photo.src},null).hasLoadedPicture,false);
 assert.equal(run(null,{key:"old",photo:old}).shownPhotoSrc,undefined);
 assert.equal(run(null,{key:"new",photo:old},"new",[],"dog").hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old},"new",[old.src]).hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old}).shownPhotoSrc,old.src);
 assert.equal(run({key:"new",src:photo.src},null).shownPhotoSrc,photo.src);
 assert.equal(run(null,null).hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old},"new",[],"cat",{private:true}).hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old},"new",[],"cat",{cue:{subject:"dog"}}).hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old},"new",[],"cat",{narration:"dog"}).hasLoadedPicture,false);
 assert.equal(run(null,{key:"new",photo:old},"new",[],"cat",{cue:{subject:"cat"}}).shownPhotoSrc,old.src);
});

test("scene replacement invalidates pending image decode before paint and retains unchanged readiness",async()=>{
 const {readFileSync}=await import("node:fs");
 const stage=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 assert.match(stage,/useLayoutEffect\(\(\)=>\{\s*const sameFrame=lastPictureKey\.current===pictureKey;\s*const sameAnswer=lastSettledPresentationKey\.current===presentationKey;[\s\S]*?if\(sameFrame&&sameAnswer&&lastPicture\.current\?\.src===photo\?\.src\)return;/);
 assert.match(stage,/if\(!sameAnswer\)\{lastSettledPicture\.current=null;lastSettledPresentationKey\.current=presentationKey\}/);
 assert.match(stage,/const old=sameAnswer&&mayRetainPicture\(lastSettledPicture\.current\)\?lastSettledPicture\.current:null/);
 const start=stage.indexOf(" useLayoutEffect(()=>{\n  if(!photo?.src)return;\n  let live=true;");
 assert.ok(start>=0,"decode invalidation is a layout cleanup");
 const end=stage.indexOf("\n },[photo?.src,pictureKey]);",start);
 assert.ok(end>start);
 const body=stage.slice(start,end+ "\n },[photo?.src,pictureKey]);".length);
 const images=[],ready=[],failed=[],last={current:null};
 class MockImage{
  constructor(){images.push(this);this.complete=false;this.naturalWidth=100;this.naturalHeight=100;}
  decode(){return new Promise(resolve=>{this.resolve=resolve});}
 }
 const begin=new Function("useLayoutEffect","photo","pictureKey","Image","imageLoadFailed","lastSettledPicture","setLoadedPicture",body);
 const startPhoto=(key,src)=>{let stop;begin(fn=>{stop=fn()},{src,title:"cat"},key,MockImage,url=>failed.push(url),last,value=>ready.push(value));return stop;};
 const stopA=startPhoto("old","https://example.org/cat.jpg");
 const first=images[0],oldError=first.onerror;const pending=first.onload();
 stopA();
 const stopB=startPhoto("new","https://example.org/cat.jpg");
 first.resolve();await pending;oldError();
 assert.deepEqual(ready,[]);assert.deepEqual(failed,[]);assert.equal(last.current,null);
 const second=images[1],fresh=second.onload();second.resolve();await fresh;
 assert.deepEqual(ready,[{key:"new",src:"https://example.org/cat.jpg"}]);
 assert.equal(last.current.src,"https://example.org/cat.jpg");
 stopB();
 assert.match(stage,/if\(staticHomeMedia&&independentTrack\)\{[\s\S]*?chooseVisual\(stillEntries\[[\s\S]*?return;\s*\}\s*if\(staticHomeMedia\)\{go\(dx<0\?1:-1\);return\}/);
});

test("retained decoded photo retains its own caption and credit until the successor is ready",async()=>{
 const {readFileSync}=await import("node:fs");
 const stage=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const start=stage.indexOf("const shownPhotoSrc=");
 const end=stage.indexOf(" const actualVisual=",start);
 assert.ok(start>=0&&end>start);
 const resolve=new Function("photo","loadedPhotoSrc","previousPicture","mediaPhotos",stage.slice(start,end)+"return {shownPhoto,creditedPhoto};");
 const cat={src:"https://example.org/cat.jpg",title:"Cat"};
 const kitten={src:"https://example.org/kitten.jpg",title:"Kitten"};
 const catCredit={imageUrl:cat.src,photographerUrl:"https://example.org/cat-author"};
 const kittenCredit={imageUrl:kitten.src,photographerUrl:"https://example.org/kitten-author"};
 assert.deepEqual(resolve(kitten,"",cat,[catCredit,kittenCredit]),{shownPhoto:cat,creditedPhoto:catCredit});
 assert.deepEqual(resolve(kitten,kitten.src,cat,[catCredit,kittenCredit]),{shownPhoto:kitten,creditedPhoto:kittenCredit});
 assert.deepEqual(resolve(kitten,"",null,[catCredit,kittenCredit]),{shownPhoto:null,creditedPhoto:null});
 assert.deepEqual(resolve(kitten,"",cat,[kittenCredit]),{shownPhoto:cat,creditedPhoto:null});
 assert.ok(stage.includes('const imageDescription=shownPhoto?.title?.trim()||""'));
 assert.ok(stage.includes('mediaKind==="photo"&&shownPhoto&&hasLoadedPicture?[creditedPhoto||shownPhoto]:[]'));
});

test("presentation export permits only attributable CC BY / CC0 media and preserves omitted assets as honest text cards",async()=>{
 const {hudHudExportCredit,hudHudExportPlan}=await import("../app/search/hudhud-presentation-video-export.ts");
 const cc={src:"https://images.example.org/a.jpg",pageUrl:"https://example.org/a",licenseUrl:"https://creativecommons.org/licenses/by/2.0/",title:"A picture",attribution:"Creator"};
 assert.match(hudHudExportCredit(cc),/Creator.*creativecommons.org\/licenses\/by\/2.0/);
 assert.ok(hudHudExportCredit({...cc,attribution:undefined,licenseUrl:"https://creativecommons.org/publicdomain/zero/1.0/"}));
 for(const patch of [
  {attribution:undefined},{pageUrl:undefined},{licenseUrl:undefined},
  {licenseUrl:"https://creativecommons.org/licenses/by-nc/4.0/"},
  {licenseUrl:"https://creativecommons.org/licenses/by-sa/4.0/"},
  {licenseUrl:"https://creativecommons.org/licenses/by-nd/4.0/"},
  {licenseUrl:"https://creativecommons.org.evil.example/licenses/by/2.0/"},
  {photographerUrl:"https://unsplash.com/@creator"}
 ])assert.equal(hudHudExportCredit({...cc,...patch}),null);
 const media=[
  {id:"a",sceneIndex:0,kind:"photo",title:"A picture",src:cc.src},
  {id:"b",sceneIndex:0,kind:"photo",title:"Unlicensed",src:"https://images.example.org/b.jpg"},
  {id:"c",sceneIndex:1,kind:"video",title:"External clip",src:null},
  {id:"d",sceneIndex:1,kind:"text",title:"Overview",src:null}
 ];
 const result=hudHudExportPlan([{narration:"First actual section."},{narration:"Second section."}],media,[cc]);
 assert.deepEqual(result.map(x=>x.text),["First actual section.","Second section."]);
 assert.equal(result[0].visuals[0].src,cc.src);
 assert.match(result[0].visuals[0].credit,/Creator/);
 assert.match(result[0].visuals[1].note,/rights unavailable/);
 assert.equal(result[0].visuals[1].src,undefined);
 assert.match(result[1].visuals[0].note,/External video not included/);
 assert.equal(result[1].visuals.length,1);
 assert.throws(()=>hudHudExportPlan([{narration:"x".repeat(1801)}],[],[]),/too long/);
 assert.throws(()=>hudHudExportPlan([{narration:""}],[],[]),/no narratable text/);
});
test("unified presenter owns one transport, reveals on activity and uses exact completed timeline",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const layer=read("app/components/HudHudLayeredPresentation.tsx");
 const track=read("app/search/HudHudPresentationTracks.tsx");
 const media=read("app/search/HudHudMediaControls.tsx");
 const dual=read("app/search/HudHudDualMedia.tsx");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const css=read("app/search/hudhud-presentation-tracks.css");
 assert.match(layer,/scenes.length>0&&!unifiedTrack\?placeTransport/);
 assert.match(layer,/placeTransport\(<HudHudVisualTrack/);
 assert.match(layer,/if\(unifiedTrack\)\{presenterActivity\(\);event.stopPropagation\(\);return;\}/);
 assert.match(layer,/onExport=\{unifiedTrack\?/);
 assert.match(track,/const \[expanded,setExpanded\]=useState\(false\)/);
 assert.match(track,/onTogglePlayback\?<button/);
 assert.match(media,/setVisible\(false\), 2000/);
 assert.match(media,/if\(unified&&started\)\{clearTimeout\(timer.current\);setVisible\(false\)\}else reveal\(\)/);
 assert.match(dual,/root.addEventListener\("hudhud:presenter-activity",activity\)/);
 assert.match(css,/opacity 500ms ease-in/);
 assert.match(css,/\.hhMediaBar,\.hhDividerTools\)\{display:none!important\}/);
 assert.match(css,/\.hhByline\[data-in-narration=true\]\{display:none\}/);
 const expr=stack.match(/const slideProgress=([^;]+);/)[1];
 const progress=new Function("completed","slideCount","scene","activeChar","return "+expr);
 assert.equal(progress(true,3,{narration:"abc"},0),1);
 assert.equal(progress(false,3,{narration:"abc"},3),.999);
 assert.equal(progress(false,3,{narration:"abc"},-1),0);
 assert.equal(progress(false,3,{narration:""},0),0);
 assert.match(stack,/index=\{completed&&slideCount>0\?slideCount-1:Math.max\(0,sceneIndex\)\}/);
});

test("video finalization and narration verification cannot strand the export on browser callback failure",async()=>{
 const {awaitHudHudExportStep}=await import("../app/search/hudhud-presentation-video-export.ts");
 const stalled=new Promise(()=>{});
 const signal=new AbortController();
 assert.equal(await awaitHudHudExportStep(Promise.resolve("video"),signal.signal,1000,"timeout"),"video");
 await assert.rejects(awaitHudHudExportStep(Promise.reject(Error("encoder error")),signal.signal,1000,"timeout"),/encoder error/);
 await assert.rejects(awaitHudHudExportStep(stalled,signal.signal,10,"encoder did not finish"),/encoder did not finish/);
 const cancelled=new AbortController();
 const pending=awaitHudHudExportStep(stalled,cancelled.signal,1000,"timeout");
 cancelled.abort();
 await assert.rejects(pending,{name:"AbortError"});
 await assert.rejects(awaitHudHudExportStep(Promise.resolve("video"),cancelled.signal,1000,"timeout"),{name:"AbortError"});
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/search/hudhud-presentation-video-export.ts",import.meta.url),"utf8");
 assert.ok(source.includes("await awaitHudHudExportStep(encoded,signal,10000"));
 assert.ok(source.includes("await awaitHudHudExportStep(blob.arrayBuffer().then"));
});

test("narration preparation bounds network and response-body stalls, and aborts the underlying request",async()=>{
 const {fetchHudHudNarration}=await import("../app/search/hudhud-presentation-video-export.ts");
 const stalled=new Promise(()=>{});
 const audio=new ArrayBuffer(4);
 const response=body=>({ok:true,headers:{get:()=>"audio/mpeg"},arrayBuffer:()=>body});
 const signal=new AbortController();
 let requestSignal;
 const fetcher=async(url,options)=>{requestSignal=options.signal;assert.equal(url,"/api/hudhud/speech");assert.equal(JSON.parse(options.body).stream,false);return response(Promise.resolve(audio))};
 assert.equal(await fetchHudHudNarration("test",signal.signal,fetcher,1000),audio);
 assert.equal(requestSignal.aborted,true);
 const network=(_url,options)=>{requestSignal=options.signal;return stalled};
 await assert.rejects(fetchHudHudNarration("test",signal.signal,network,10),/preparation timed out/);
 assert.equal(requestSignal.aborted,true);
 const body=async(_url,options)=>{requestSignal=options.signal;return response(stalled)};
 await assert.rejects(fetchHudHudNarration("test",signal.signal,body,10),/preparation timed out/);
 assert.equal(requestSignal.aborted,true);
 const cancel=new AbortController();
 const pending=fetchHudHudNarration("test",cancel.signal,body,1000);
 cancel.abort();
 await assert.rejects(pending,{name:"AbortError"});
 assert.equal(requestSignal.aborted,true);
 await assert.rejects(fetchHudHudNarration("test",signal.signal,async()=>({ok:false}),1000),/temporarily unavailable/);
 await assert.rejects(fetchHudHudNarration("test",signal.signal,async()=>response(Promise.resolve(new ArrayBuffer(0))),1000),/Invalid narration audio/);
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/search/hudhud-presentation-video-export.ts",import.meta.url),"utf8");
 assert.ok(source.includes("await fetchHudHudNarration(segment.text,signal)"));
 assert.ok(source.includes("await awaitHudHudExportStep(context.decodeAudioData(data),signal,15000"));
 assert.equal(source.match(/await awaitHudHudExportStep\(context\.resume\(\),signal,10000/g)?.length,2);
 assert.ok(source.includes("await awaitHudHudExportStep(context.close(),new AbortController().signal,3000"));
});


test("same-session export cache invalidates changed narration, ordered visuals and source rights, not equivalent data",async()=>{
 const {hudHudExportPlanKey}=await import("../app/search/hudhud-presentation-video-export.ts");
 const cc={src:"https://images.example.org/a.jpg",pageUrl:"https://example.org/a",licenseUrl:"https://creativecommons.org/licenses/by/4.0/",title:"Photo",attribution:"Creator"};
 const scenes=[{narration:"First narration."},{narration:"Second narration."}];
 const entries=[{id:"a",sceneIndex:0,kind:"photo",title:"Photo",src:cc.src},{id:"b",sceneIndex:0,kind:"app",title:"Reference",href:"https://example.org/ref"}];
 const key=hudHudExportPlanKey(scenes,entries,[cc]);
 assert.ok(key?.includes(cc.src));
 assert.equal(hudHudExportPlanKey(scenes.map(s=>({...s})),entries.map(e=>({...e})),[{...cc}]),key);
 assert.notEqual(hudHudExportPlanKey([{narration:"Updated narration."},scenes[1]],entries,[cc]),key);
 assert.notEqual(hudHudExportPlanKey(scenes,[...entries].reverse(),[cc]),key);
 assert.notEqual(hudHudExportPlanKey(scenes,entries,[{...cc,licenseUrl:undefined}]),key);
 assert.notEqual(hudHudExportPlanKey(scenes,entries,[{...cc,attribution:"Different creator"}]),key);
 assert.equal(hudHudExportPlanKey(scenes,entries,[cc,{...cc,src:"https://images.example.org/unrelated.jpg"}]),key);
 assert.equal(hudHudExportPlanKey([],entries,[cc]),null);
 const {readFileSync}=await import("node:fs");
 const hook=readFileSync(new URL("../app/search/useHudHudPresentationExport.ts",import.meta.url),"utf8");
 assert.ok(hook.includes("useLayoutEffect(()=>{"));
 assert.ok(hook.includes("},[session,enabled,planKey]);"));
 assert.ok(hook.includes("active.current?.abort();active.current=null;"));
 assert.ok(hook.includes("URL.revokeObjectURL(file.current.url)"));
 assert.ok(hook.includes("if(active.current!==controller)return;"));
});


test("video export requires a decoded tail frame, not merely complete audio/container duration",async()=>{
 const {verifyHudHudVideoTail}=await import("../app/search/hudhud-presentation-video-export.ts");
 class FakeVideo extends EventTarget{
  currentTime=0;seeking=false;muted=false;paused=false;callback=null;
  requestVideoFrameCallback(cb){this.callback=cb;return 1}
  cancelVideoFrameCallback(){this.callback=null}
  play(){return Promise.resolve()}
  pause(){this.paused=true}
  frameAt(mediaTime){const cb=this.callback;this.callback=null;cb?.(0,{mediaTime})}
 }
 const signal=new AbortController().signal;
 const good=new FakeVideo(),verified=verifyHudHudVideoTail(good,3,signal,1000);
 assert.equal(good.currentTime,2.5);assert.equal(good.muted,true);
 good.frameAt(2.5);await verified;assert.equal(good.paused,true);assert.equal(good.callback,null);
 const short=new FakeVideo(),rejected=verifyHudHudVideoTail(short,3,signal,1000);
 short.frameAt(.367);short.dispatchEvent(new Event("ended"));
 await assert.rejects(rejected,/ended before its final frames/);assert.equal(short.paused,true);
 const stale=new FakeVideo(),waiting=verifyHudHudVideoTail(stale,3,signal,1000);
 stale.seeking=true;stale.frameAt(2.5);stale.seeking=false;stale.frameAt(2.5);await waiting;
 const stalled=new FakeVideo();
 await assert.rejects(verifyHudHudVideoTail(stalled,3,signal,10),/Could not verify the final video frames/);assert.equal(stalled.callback,null);
 const aborted=new AbortController(),cancelled=new FakeVideo(),pending=verifyHudHudVideoTail(cancelled,3,aborted.signal,1000);
 aborted.abort();await assert.rejects(pending,{name:"AbortError"});assert.equal(cancelled.paused,true);
 await assert.rejects(verifyHudHudVideoTail(new FakeVideo(),3,aborted.signal,1000),{name:"AbortError"});
 const unsupported=new FakeVideo();unsupported.requestVideoFrameCallback=undefined;
 await assert.rejects(verifyHudHudVideoTail(unsupported,3,signal,1000),/cannot verify/);
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/search/hudhud-presentation-video-export.ts",import.meta.url),"utf8");
 assert.ok(source.includes("await verifyHudHudVideoTail(video,expected,signal);check(signal);"));
});

test("export narration coverage rejects missing voiced sections despite audible full-duration recording",async()=>{
 const {hudHudExportNarrationCoverage}=await import("../app/search/hudhud-presentation-video-export.ts");
 const buffer=(seconds,parts,rate=48000)=>{
  const data=new Float32Array(Math.round(seconds*rate));
  for(const [start,end] of parts)for(let i=Math.round(start*rate);i<Math.min(data.length,Math.round(end*rate));i++)data[i]=.1*Math.sin(2*Math.PI*440*i/rate);
  return {duration:seconds,sampleRate:rate,numberOfChannels:1,getChannelData:()=>data};
 };
 const voiced={duration:2,audio:buffer(2,[[0,2]])};
 const segments=[voiced,voiced,voiced];
 assert.equal(hudHudExportNarrationCoverage(buffer(6.3,[[.15,6.15]],44100),segments),true);
 assert.equal(hudHudExportNarrationCoverage(buffer(6.3,[[.15,2.15],[4.15,6.15]]),segments),false);
 assert.equal(hudHudExportNarrationCoverage(buffer(6.3,[[.15,4.15]]),segments),false);
 assert.equal(hudHudExportNarrationCoverage(buffer(6.3,[[2.15,6.15]]),segments),false);
 assert.equal(hudHudExportNarrationCoverage(buffer(6.3,[]),segments),false);
 const pauses={duration:2,audio:buffer(2,[[.5,1]])};
 assert.equal(hudHudExportNarrationCoverage(buffer(5.8,[[.65,1.15],[4.15,5.65]]),[pauses,{duration:1.5},{duration:2,audio:buffer(2,[[.5,2]])}]),true);
 assert.equal(hudHudExportNarrationCoverage(buffer(2.3,[[.15,2.15]]),[{duration:2,audio:buffer(2,[])}]),false);
 assert.equal(hudHudExportNarrationCoverage(buffer(2,[]),[{duration:1.5}]),false);
 const {readFileSync}=await import("node:fs");
 const source=readFileSync(new URL("../app/search/hudhud-presentation-video-export.ts",import.meta.url),"utf8");
 assert.ok(source.includes("if(!hudHudExportNarrationCoverage(decoded,segments))throw Error"));
 assert.ok(source.includes("await verifyVideo(blob,context,total,segments,signal)"));
});

test("short sustained narration cannot borrow verification from adjacent sections",async()=>{
 const {hudHudExportNarrationCoverage:coverage}=await import("../app/search/hudhud-presentation-video-export.ts");
 const buffer=(duration,parts,rate=48000)=>{
  const samples=new Float32Array(Math.round(duration*rate));
  for(const [a,b] of parts)for(let i=Math.round(a*rate);i<Math.min(samples.length,Math.round(b*rate));i++)samples[i]=.1*Math.sin(2*Math.PI*440*i/rate);
  return {duration,sampleRate:rate,numberOfChannels:1,getChannelData:()=>samples};
 };
 const voice=duration=>({duration,audio:buffer(duration,[[0,duration]])});
 const middle=[voice(2),voice(.3),voice(2)],first=[voice(.3),voice(2)],last=[voice(2),voice(.3)];
 // Nominal recorder lead and synthetic +/-100 ms variation, not device measurements.
 for(const lead of [.05,.15,.25]){
  assert.equal(coverage(buffer(4.7,[[lead,lead+4.3]],44100),middle),true);
  assert.equal(coverage(buffer(4.7,[[lead,lead+2],[lead+2.3,lead+4.3]]),middle),false);
  assert.equal(coverage(buffer(2.7,[[lead+.3,lead+2.3]]),first),false);
  assert.equal(coverage(buffer(2.7,[[lead,lead+2]]),last),false);
  assert.equal(coverage(buffer(.7,[[lead,lead+.3]]),[voice(.3)]),true);
 }
 assert.equal(coverage(buffer(2.6,[[.15,2.45]],44100),first),true);
 assert.equal(coverage(buffer(2.6,[[.15,2.45]],44100),last),true);
 // Sparse/edge-only source speech retains the existing bounded window check.
 assert.equal(coverage(buffer(.6,[[.15,.2]]),[{duration:.3,audio:buffer(.3,[[0,.05]])}]),true);
});


test("export rejects omitted short and medium sustained sections between or beside other speech",async()=>{
 const {hudHudExportNarrationCoverage:coverage}=await import("../app/search/hudhud-presentation-video-export.ts");
 // Deterministic synthetic source/recording signals with lead variation, not browser measurements.

 const buffer=(duration,parts,rate=48000)=>{
  const samples=new Float32Array(Math.round(duration*rate));
  for(const [a,b] of parts)for(let i=Math.round(a*rate);i<Math.min(samples.length,Math.round(b*rate));i++)samples[i]=.1*Math.sin(2*Math.PI*440*i/rate);
  return {duration,sampleRate:rate,numberOfChannels:1,getChannelData:()=>samples};
 };
 const voice=duration=>({duration,audio:buffer(duration,[[0,duration]])});
 for(const d of [.25,.3,.5,.51,.6,.75,1,1.25,1.5,2])for(const lead of [.05,.15,.25]){
  const total=4+d;
  assert.equal(coverage(buffer(total+.4,[[lead,lead+total]],44100),[voice(2),voice(d),voice(2)]),true,`complete ${d}/${lead}`);
  assert.equal(coverage(buffer(total+.4,[[lead,lead+2],[lead+2+d,lead+total]],44100),[voice(2),voice(d),voice(2)]),false,`omitted middle ${d}/${lead}`);
  assert.equal(coverage(buffer(2+d+.4,[[lead+d,lead+d+2]]),[voice(d),voice(2)]),false,`omitted first ${d}/${lead}`);
  assert.equal(coverage(buffer(2+d+.4,[[lead,lead+2]]),[voice(2),voice(d)]),false,`omitted last ${d}/${lead}`);
  assert.equal(coverage(buffer(d+.4,[[lead,lead+d]]),[voice(d)]),true,`solo ${d}/${lead}`);
 }
 for(const d of [.3,.75,1.25])assert.equal(coverage(buffer(d+.3,[[.15,.2]]),[{duration:d,audio:buffer(d,[[0,.05]])}]),true,`sparse ${d}`);
});

test("export preserves sparse multi-burst narration across bounded recorder lead",async()=>{
 const {hudHudExportNarrationCoverage:coverage}=await import("../app/search/hudhud-presentation-video-export.ts");
 const buffer=(duration,parts,rate=48000)=>{
  const samples=new Float32Array(Math.round(duration*rate));
  for(const [a,b] of parts)for(let i=Math.round(a*rate);i<Math.min(samples.length,Math.round(b*rate));i++)samples[i]=.1*Math.sin(2*Math.PI*440*i/rate);
  return {duration,sampleRate:rate,numberOfChannels:1,getChannelData:()=>samples};
 };
 // Exact post-merge review reproduction, plus different durations and positions.
 for(const [d,parts] of [[.51,[[.245,.255],[.335,.345],[.425,.435]]],[.45,[[.11,.12],[.20,.21],[.29,.30]]],[.75,[[.23,.24],[.39,.40],[.55,.56]]],[1.25,[[.30,.31],[.58,.59],[.90,.91]]]]){
  const source={duration:d,audio:buffer(d,parts)};
  for(const lead of [.05,.15,.25]){
   const shifted=parts.map(([a,b])=>[a+lead,b+lead]);
   assert.equal(coverage(buffer(d+.4,shifted,44100),[source]),true,`sparse complete ${d}/${lead}`);
   assert.equal(coverage(buffer(d+.4,[]),[source]),false,`sparse silent ${d}/${lead}`);
  }
 }
});

test("export checks interior coverage of longer sustained narration without rejecting pauses or sparse speech",async()=>{
 const {hudHudExportNarrationCoverage:coverage}=await import("../app/search/hudhud-presentation-video-export.ts");
 const buffer=(duration,parts,rate=16000)=>{
  const samples=new Float32Array(Math.ceil(duration*rate));
  for(const [a,b] of parts)for(let i=Math.max(0,Math.round(a*rate));i<Math.min(samples.length,Math.round(b*rate));i++)samples[i]=.2*Math.sin(2*Math.PI*440*i/rate);
  return {duration,sampleRate:rate,numberOfChannels:1,getChannelData:()=>samples};
 };
 // Deterministic synthetic signals, not real speech or device measurements.
 for(const d of [1.51,1.75,2,2.5,3,5,8])for(const lead of [.05,.15,.25]){
  const complete=[[0,d]],paused=[[0,d*.3],[d*.6,d]],sparse=Array.from({length:Math.floor(d/.22)},(_,i)=>[i*.22,i*.22+.04]);
  for(const [name,parts] of [["sustained",complete],["paused",paused],["sparse",sparse]]){
   assert.equal(coverage(buffer(d+.35,parts.map(([a,b])=>[a+lead,b+lead])),[{duration:d,audio:buffer(d,parts)}]),true,`complete ${name} ${d}/${lead}`);
  }
  const omitted=[[0,d/2-.35],[d/2+.35,d]];
  assert.equal(coverage(buffer(d+.35,omitted.map(([a,b])=>[a+lead,b+lead])),[{duration:d,audio:buffer(d,complete)}]),false,`700ms interior omission ${d}/${lead}`);
 }
});

test("cumulative clipping ancestors cannot publish a fully concealed decoded photo",async()=>{
 const {readFileSync}=await import("node:fs");
 const raw=readFileSync(new URL("../app/lib/hudhud-rendered-photo.ts",import.meta.url),"utf8");
 const start=raw.indexOf("export function photoInView"),end=raw.indexOf("// A loaded DOM image",start);
 assert.ok(start>=0&&end>start);
 const visible=new Function("document","innerHeight","innerWidth","getComputedStyle",
  raw.slice(start,end).replace("export function","function").replace("img:HTMLImageElement","img").replace("el:HTMLElement|null","el")+"return photoInView")({hidden:false},100,100,node=>node.style);
 const rect=(left,top,right,bottom)=>({left,top,right,bottom,width:right-left,height:bottom-top});
 const element=(bounds,style={},parentElement=null,extra={})=>({getBoundingClientRect:()=>bounds,parentElement,
  style:{display:"block",visibility:"visible",opacity:"1",overflow:"visible",...style},classList:{contains:()=>false},dataset:{},...extra});
 const clip=(bounds,parent=null,overflow="hidden")=>element(bounds,{overflow},parent);
 const base=rect(0,0,100,100);
 const img=(parent=null,bounds=base,extra={})=>element(bounds,{},parent,{isConnected:true,complete:true,naturalWidth:100,naturalHeight:100,...extra});
 const cases=[
  ["plain",img(),true],
  ["horizontal disjoint",img(clip(rect(0,0,40,100),clip(rect(60,0,100,100)))),false],
  ["vertical disjoint",img(clip(rect(0,0,100,40),clip(rect(0,60,100,100)))),false],
  ["horizontal partial",img(clip(rect(0,0,70,100),clip(rect(50,0,100,100)))),true],
  ["vertical partial",img(clip(rect(0,0,100,70),clip(rect(0,50,100,100)))),true],
  ["touching only",img(clip(rect(0,0,50,100),clip(rect(50,0,100,100)))),false],
  ["clip overflow",img(clip(rect(0,0,40,100),clip(rect(60,0,100,100),null,"clip"))),false],
  ["unclipped parent",img(element(rect(60,0,100,100),{},clip(rect(0,0,40,100)))),true],
  ["outside viewport",img(null,rect(100,0,200,100)),false],
  ["hidden ancestor",img(element(base,{visibility:"hidden"})),false],
  ["not decoded",img(null,base,{naturalWidth:0}),false],
  ["viewport and ancestor disjoint",img(clip(rect(110,0,150,100)),rect(0,0,150,100)),false],
  ["viewport and ancestor overlap",img(clip(rect(80,0,150,100)),rect(0,0,150,100)),true]
 ];
 for(const [name,node,expected] of cases)assert.equal(visible(node),expected,name);
});

import {hudHudWeddingFlowerTopics,hudHudWeddingFlowerCaption,hudHudTopicTitle,hudHudTopicEmoji} from "../app/lib/hudhud-presentation-topic.ts";
test("owner wedding example resolves to bounded public floral subjects, not spoken filler",()=>{
 const q="deal with blue flowers and weddings most popular";
 assert.deepEqual(hudHudWeddingFlowerTopics(q),["blue wedding flowers","blue bridal bouquet","blue wedding floral centerpieces"]);
 assert.equal(hudHudTopicTitle(q,null),"Blue wedding flowers");
 assert.equal(hudHudTopicEmoji(q,null),"💐");
 assert.equal(hudHudWeddingFlowerCaption("Blue hydrangeas in a bridal bouquet",q),true);
 assert.equal(hudHudWeddingFlowerCaption("Blue floral centerpieces at a wedding",q),true);
 for(const title of ["Red wedding bouquets","Blue ocean at a wedding","Blue flowers in a garden","Wedding flower color palette","Blue wedding flowers AI generated"]){assert.equal(hudHudWeddingFlowerCaption(title,q),false,title)}
 for(const q of ["my blue flowers and wedding","no photos of blue wedding flowers","blue wedding flowers for our private ceremony","not blue wedding flowers"]){assert.deepEqual(hudHudWeddingFlowerTopics(q),[],q)}
 assert.equal(hudHudWeddingFlowerCaption("Ordinary cats","cats"),null);
 assert.equal(hudHudTopicEmoji("yes",null),"👍");
 assert.equal(hudHudTopicEmoji("Explain astronomy","astronomy"),"🤔");
 assert.equal(hudHudIndependentVisualTrack([],[{kind:"answer",narration:"Answer"}],"Answer")[0].title,"Topic");
});
test("presentation follow is the accessible adjacent control, not a second microphone session",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const controls=read("app/search/HudHudPaneControls.tsx"),stack=read("app/search/SearchHudHudCardStack.tsx"),shelf=read("app/search/HudHudSpeechShelf.tsx"),css=read("app/search/hudhud-presentation-tracks.css"),images=read("app/search/useHudHudTopicImages.ts");
 assert.doesNotMatch(controls,/getUserMedia|Test microphone|Stop microphone test/);
 assert.ok(controls.includes('className="hhFollowHudHud"'));
 assert.ok(controls.includes('aria-pressed={following}'));
 assert.ok(stack.includes("onFollowingChange={updateFollow}"));
 assert.ok(stack.includes("onExplanationExpand={independentNarration?toggleExplanation:undefined}"));
 assert.ok(shelf.includes("onExplanationExpand?.(delta<0)"));
 assert.ok(css.includes("top:25%!important"));
 assert.ok(css.includes("clamp(16px,calc(2.8vw + 2px),22px)"));
 assert.ok(css.includes("background:transparent"));
 assert.ok(images.includes('replace(/wedding flowers$/,"wedding bouquet")'));
});

test("still-image tray filters genuine photos without changing the full export track or explanation transport",async()=>{
 const {readFileSync}=await import("node:fs");
 const stage=readFileSync(new URL("../app/components/HudHudLayeredPresentation.tsx",import.meta.url),"utf8");
 const tray=readFileSync(new URL("../app/search/HudHudPresentationTracks.tsx",import.meta.url),"utf8");
 const entries=[{kind:"photo",id:"p",src:"https://example.org/p.jpg",title:"Photo"},{kind:"photo",id:"bad",src:"https://example.org/bad.jpg"},{kind:"text",id:"t",src:null},{kind:"video",id:"v",src:"https://example.org/poster.jpg"}];
 const source=stage.match(/const stillEntries=([^;]+);/)[1].replace("entry.src!","entry.src");
 const filtered=new Function("independentEntries","blockedPhotos","return "+source)(entries,new Set([entries[1].src]));
 assert.deepEqual(filtered.map(e=>e.id),["p"]);
 assert.equal(entries.length,4);
 const begin=stage.indexOf("const chooseVisual="),end=stage.indexOf(" const quoteKey=",begin);
 const body=stage.slice(begin,end).replace("(entry:HudHudTrackEntry)","(entry)")+"return chooseVisual;";
 const actions=[],photo={imageUrl:entries[0].src,photographerUrl:"https://example.org/creator",title:"Photo"};
 const names=["setVisualSelection","setGridOpen","setBrowsing","setPhotoPage","setMediaExpanded","setShowVideo","setVideoMenuOpen","setPinnedPhoto","trackUnsplashPhotoSelection","revealTransport"];
 const choose=new Function("blockedPhotos","mediaPhotos","presentationKey",...names,body)(new Set([entries[1].src]),[photo],"session",...names.map(name=>value=>actions.push([name,value])));
 choose(entries[1]);choose(entries[2]);choose(entries[3]);assert.equal(actions.length,0);
 choose(entries[0]);assert.deepEqual(actions.find(a=>a[0]==="setPinnedPhoto")[1],{...photo,src:photo.imageUrl});
 assert.deepEqual(actions.find(a=>a[0]==="setBrowsing"),["setBrowsing",false]);
 assert.doesNotMatch(body,/onPause|onSelectSlide|onPlayFrom|setViewIndex|setVisualIndex/);
 assert.match(stage,/useHudHudPresentationExport\(\{[^\n]+entries:independentEntries/);
 assert.match(tray,/entries\.length\}<\/strong>/);
 assert.doesNotMatch(tray,/entries\.length\+" available"|hhVisualTrackTileIndex|hhVisualTrackGlyph|<small>\{entry.title\}/);
 assert.match(stage,/stillGridEntries\.map/);
 assert.doesNotMatch(stage,/hldMovieGridCaption|hldMovieGridSymbol/);
});

test("three-card Home cannot re-expose the overlapped legacy composer",async()=>{
 const {readFileSync}=await import("node:fs");
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const legacy=read("app/search/search-cinematic-black.css");
 const triple=read("app/search/hudhud-home-three-cards.css");
 const stack=read("app/search/SearchHudHudCardStack.tsx");
 const card=read("app/search/HudHudHomeThreeCards.tsx");
 const original=".smhPage.smhEditorialFit .shcRestoredCommandDock>.shcVoiceEntrance";
 const guard='.smhPage.smhEditorialFit .hhPanes[data-three-cards="true"]>.shcRestoredCommandDock>.shcVoiceEntrance';
 assert.ok(legacy.includes(original+"{"));
 assert.ok(legacy.includes("display:block!important;overflow:hidden!important;"));
 assert.ok(legacy.includes(guard+"{display:none!important}"));
 assert.ok(triple.includes('.hhPanes[data-three-cards="true"]>.shcRestoredCommandDock>.shcVoiceEntrance{display:none!important}'));
 assert.ok(stack.includes('data-three-cards={triple?"true":undefined}'));
 assert.ok(stack.includes('{triple&&<HudHudHomeThirdCard'));
 assert.ok(stack.includes('<HudHudHomeVisualizer'));
 assert.ok(card.includes('className="hhThirdComposer"'));
 assert.ok(card.includes('aria-label="Ask a question"'));
 assert.ok(card.includes('aria-label="Send question"'));
});
