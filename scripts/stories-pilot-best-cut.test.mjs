import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {digest,evaluateBestCut,selectBestCut,validateBestCut} from '../lib/server/stories-pilot-best-cut.mjs';
import {composeStoriesBestCut} from '../lib/server/stories-pilot-compose.mjs';
const config={ffmpeg:process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg',ffprobe:process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe'};
const binding={ownerId:'owner',jobId:'job',revision:7};
function take(id,colors){
 const args=colors.flatMap(c=>['-f','lavfi','-i','color='+c+':s=320x240:r=24:d=2']);
 const bytes=execFileSync(config.ffmpeg,['-v','error',...args,'-filter_complex',colors.map((_,i)=>'['+i+':v]').join('')+'concat=n='+colors.length+':v=1:a=0[out]','-map','[out]','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
 return {...binding,id,bytes,sha256:digest(bytes),frames:colors.length*48};
}
const a=take('A',['red','yellow','lime']),b=take('B',['blue','magenta','cyan']),c=take('C',['white','gray','black']);
const range=(t,beat,start,end,quality,entry,exit)=>({takeId:t.id,sha256:t.sha256,beat,start,end,quality,entry,exit});
const beats=['intro','action','reaction','end'];
const candidates=[
 range(a,'intro',0,24,95,'start','one'),range(b,'intro',0,24,40,'start','one'),
 range(b,'action',48,72,94,'one','two'),range(a,'action',48,72,70,'one','two'),
 range(a,'reaction',96,120,92,'two','three'),range(b,'reaction',96,120,100,'wrong','three'),
 range(c,'end',0,24,91,'three','done'),range(b,'end',96,120,50,'three','done')
];
const sample=(bytes,frame)=>execFileSync(config.ffmpeg,['-v','error','-i','pipe:0','-vf','select=eq(n\\,'+frame+'),crop=2:2:640:360,scale=1:1','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{input:bytes});
test('real three-take A/B/A/C edit chooses exact source ranges and rejects a higher-scored continuity conflict',async()=>{
 const takes=[a,b,c],edl=selectBestCut(takes,binding,{beats,candidates,minFrames:96,maxFrames:96});
 assert.deepEqual(edl.segments.map(s=>s.takeId),['A','B','A','C']);
 assert.deepEqual(edl.segments.map(s=>s.outputStart),[0,24,48,72]);
 assert.ok(Object.isFrozen(edl.segments[0]));
 const original=takes.map(t=>digest(t.bytes));
 const result=await composeStoriesBestCut(takes,binding,edl,config);
 assert.equal(result.seconds,4);assert.equal(result.decisionHash,edl.decisionHash);
 assert.equal(result.bytes.subarray(4,8).toString(),'ftyp');
 for(const i of [0,23]){const p=sample(result.bytes,i);assert.ok(p[0]>200&&p[1]<40&&p[2]<40)}
 for(const i of [24,47]){const p=sample(result.bytes,i);assert.ok(p[0]>200&&p[1]<40&&p[2]>200)}
 for(const i of [48,71]){const p=sample(result.bytes,i);assert.ok(p[0]<40&&p[1]>200&&p[2]<40)}
 for(const i of [72,95]){const p=sample(result.bytes,i);assert.ok(p.every(v=>v>230))}
 assert.deepEqual(takes.map(t=>digest(t.bytes)),original);
});
test('real two-take A/B/A edit with nonuniform frame ranges and variable duration',async()=>{
 const takes=[a,b],edl=selectBestCut(takes,binding,{beats:beats.slice(0,3),candidates:[range(a,'intro',7,37,90,'start','one'),range(b,'action',65,89,90,'one','two'),range(a,'reaction',101,119,90,'two','three')],minFrames:60,maxFrames:84});
 assert.equal(edl.frames,72);
 const result=await composeStoriesBestCut(takes,binding,edl,config);
 assert.equal(result.seconds,3);
 assert.ok(sample(result.bytes,29)[0]>200);
 assert.ok(sample(result.bytes,30)[2]>200);
 assert.ok(sample(result.bytes,53)[2]>200);
 assert.ok(sample(result.bytes,54)[1]>200);
});
test('reject missing beats, continuity conflict, impossible length, stale or foreign source, tampering and corrupt bytes',async()=>{
 const takes=[a,b,c],opts={beats,candidates,minFrames:96,maxFrames:96};
 const edl=selectBestCut(takes,binding,opts);
 assert.throws(()=>selectBestCut(takes,binding,{...opts,candidates:candidates.filter(x=>x.beat!=='end')}),/insufficient/);
 assert.throws(()=>selectBestCut(takes,binding,{...opts,candidates:candidates.filter(x=>x.beat!=='reaction'||x.entry==='wrong')}),/no-compatible/);
 assert.throws(()=>selectBestCut(takes,binding,{...opts,minFrames:97,maxFrames:100}),/no-compatible/);
 assert.throws(()=>validateBestCut(takes,{...binding,revision:8},edl),/binding/);
 assert.throws(()=>validateBestCut([{...a,ownerId:'foreign'},b,c],binding,edl),/binding/);
 assert.throws(()=>validateBestCut(takes,binding,{...edl,frames:95}),/binding/);
 await assert.rejects(composeStoriesBestCut([{...a,bytes:Buffer.alloc(32)},b,c],binding,edl,config),/binding/);
 const bytes=Buffer.alloc(32),bad={...a,bytes,sha256:digest(bytes)},badTakes=[bad,b,c];
 const badEdl=selectBestCut(badTakes,binding,{...opts,candidates:candidates.map(x=>x.takeId==='A'?{...x,sha256:bad.sha256}:x)});
 await assert.rejects(composeStoriesBestCut(badTakes,binding,badEdl,config),/composition-failed/);
});

test('optional first-party branding adds exactly 12 fade frames on each side and preserves every content frame',async()=>{
 const takes=[a,b],edl=selectBestCut(takes,binding,{beats:['intro','action'],candidates:[range(a,'intro',0,24,90,'start','one'),range(b,'action',0,24,90,'one','done')],minFrames:48,maxFrames:48});
 const result=await composeStoriesBestCut(takes,binding,edl,{...config,branded:true});
 assert.equal(result.seconds,3);assert.equal(result.decisionHash,edl.decisionHash);
 assert.deepEqual(result.branding,{version:'1muslim-live-fade-v1',introFrames:12,outroFrames:12,contentStartFrame:12,contentEndFrame:60,frames:72});
 const pixels=execFileSync(config.ffmpeg,['-v','error','-i','pipe:0','-vf','scale=160:90','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{input:result.bytes,maxBuffer:4*1024*1024});
 const size=160*90*3;
 assert.equal(pixels.length,72*size);
 function frame(n){return pixels.subarray(n*size,(n+1)*size);}
 function brightness(n){return frame(n).reduce((sum,v)=>sum+v,0);}
 assert.ok(frame(0).every(v=>v<=3));assert.ok(frame(71).every(v=>v<=3));
 assert.ok(brightness(5)>brightness(0)&&brightness(11)>brightness(5));
 assert.ok(brightness(60)>brightness(65)&&brightness(65)>brightness(71));
 for(let n=12;n<60;n++){
  const p=frame(n).subarray((45*160+80)*3,(45*160+80)*3+3);
  assert.ok(n<36?p[0]>200&&p[1]<40&&p[2]<40:p[2]>200&&p[0]<40&&p[1]<40);
 }
 assert.equal(edl.frames,48);
 await assert.rejects(composeStoriesBestCut(takes,binding,edl,{...config,branded:'true'}),/invalid-best-cut-branding/);
});

test('compares best trimmed cut against eligible single-take and complete straight-concat baselines without changing the EDL',()=>{
 const takes=[a,b],plan={beats:['intro','end'],minFrames:144,maxFrames:288,candidates:[
  range(a,'intro',0,72,95,'start','middle'),range(a,'intro',0,144,80,'start','middle'),
  range(a,'end',72,144,60,'middle','done'),range(b,'end',0,144,90,'middle','done'),
  range(b,'end',72,144,95,'middle','done')
 ]};
 const result=evaluateBestCut(takes,binding,plan);
 assert.deepEqual(result.comparison.selected,{score:190,frames:144,switches:1,takeIds:['A','B']});
 assert.deepEqual(result.comparison.singleTake,{score:155,frames:144,switches:0,takeIds:['A']});
 assert.deepEqual(result.comparison.straightConcat,{score:170,frames:288,switches:1,takeIds:['A','B']});
 assert.deepEqual(result.decision,selectBestCut(takes,binding,plan));
 assert.deepEqual(validateBestCut(takes,binding,result.decision),result.decision);
 assert.ok(Object.isFrozen(result.comparison.straightConcat.takeIds));
 const short=evaluateBestCut(takes,binding,{...plan,maxFrames:144});
 assert.equal(short.comparison.straightConcat,null);
 const noSingle=evaluateBestCut(takes,binding,{...plan,candidates:plan.candidates.filter(x=>x.beat!=='end'||x.takeId!=='A')});
 assert.equal(noSingle.comparison.singleTake,null);
});

test('byte-identical aliases cannot manufacture a second take or repeat an already used range',()=>{
 const alias={...a,id:'alias',bytes:Buffer.from(a.bytes)};
 const plan={beats:['intro','end'],minFrames:48,maxFrames:48,candidates:[
  range(a,'intro',0,24,95,'start','middle'),range(alias,'end',0,24,100,'middle','done')
 ]};
 assert.throws(()=>selectBestCut([a,alias],binding,plan),/invalid-best-cut-binding/);
 assert.throws(()=>selectBestCut([a,b,alias],binding,plan),/invalid-best-cut-binding/);
 const independent={...plan,candidates:[plan.candidates[0],range(b,'end',0,24,90,'middle','done')]};
 assert.deepEqual(selectBestCut([a,b],binding,independent).segments.map(s=>s.takeId),['A','B']);
 const sequential={...plan,candidates:[plan.candidates[0],range(a,'end',24,48,90,'middle','done')]};
 assert.deepEqual(selectBestCut([a,b],binding,sequential).segments.map(s=>s.takeId),['A','A']);
});
