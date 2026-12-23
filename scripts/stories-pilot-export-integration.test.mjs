import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {storiesPilotPrivateMedia} from '../lib/server/stories-pilot-private-media.mjs';
import {exportStoriesPilot} from '../lib/server/stories-pilot-export.mjs';
import {composeStoriesPilot} from '../lib/server/stories-pilot-compose.mjs';
const ffmpeg=process.env.STORIES_TEST_FFMPEG||'/usr/bin/ffmpeg';
const ffprobe=process.env.STORIES_TEST_FFPROBE||'/usr/bin/ffprobe';
const hash=b=>createHash('sha256').update(b).digest('hex');

// Offline fixture: real encoded video and hashes, simulated database/storage/consent.
// No provider or production access. Requires FFmpeg/FFprobe in a trusted local environment.
test('private media to real 15-second export, targeted replacement and revocation',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'stories-export-integration-'));
 try{
  const make=async(color,seconds)=>{
   const path=join(dir,`${color}.mp4`);
   execFileSync(ffmpeg,['-nostdin','-v','error','-f','lavfi','-i',`color=c=${color}:s=320x240:r=24:d=${seconds}`,'-an','-c:v','libx264','-threads','1','-pix_fmt','yuv420p',path]);
   return readFile(path);
  };
  const ownerId='owner',jobId='job';
  const job={id:jobId,ownerId,revision:0,cancelled:false,reference:{characterId:'character',version:'v1',sha256:'a'.repeat(64)},shots:[{seconds:7},{seconds:8}]};
  const objects=new Map();let consent=true,compositions=0;
  const store={get:async(id,owner)=>id===jobId&&owner===ownerId?structuredClone(job):null};
  const storage={getBucket:async()=>({data:{id:'stories-pilot-private',public:false,file_size_limit:32*1024*1024,allowed_mime_types:['video/mp4']}}),from:()=>({upload:async(key,bytes,options)=>{assert.equal(options.upsert,false);if(!objects.has(key))objects.set(key,Buffer.from(bytes));return {};},download:async key=>({data:objects.has(key)?new Blob([objects.get(key)],{type:'video/mp4'}):null})})};
  const media=storiesPilotPrivateMedia({storage,store,verifiedOwnerId:ownerId,writeMedia:async ({active,upload})=>{if(!await active())return false;try{await upload()}catch{}return true;}});
  const attach=async(shot,bytes,attemptId)=>{
   const s=job.shots[shot],operation=`op-${attemptId}`,assetId=hash(JSON.stringify([ownerId,jobId,shot,attemptId,operation])),sha256=hash(bytes);
   s.attempt={id:attemptId,operation,phase:'running'};job.revision++;
   const receipt=await media.putPrivate({ownerId,jobId,shot,attemptId,operation,assetId,sha256,bytes,seconds:s.seconds,mediaType:'video/mp4'});
   assert.equal(receipt.kind,'stored');s.attempt.phase='completed';s.assetId=assetId;s.assetSha256=sha256;job.revision++;
  };
  await attach(0,await make('red',7),'first');await attach(1,await make('blue',8),'second');
  const deps={store,verifiedOwnerId:ownerId,readShot:media.readShot,authorize:async()=>consent,compose:async clips=>{compositions++;return composeStoriesPilot(clips,{ffmpeg,ffprobe});}};
  const run=()=>exportStoriesPilot(deps,{ownerId,jobId,revision:job.revision});
  const inspect=async(result,name)=>{
   assert.equal(result.kind,'composed');assert.equal(result.sha256,hash(result.bytes));assert.equal(result.seconds,15);
   const path=join(dir,`${name}.mp4`);await writeFile(path,result.bytes);
   const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-show_entries','stream=codec_name,width,height,nb_frames:format=duration','-of','json',path],{encoding:'utf8'}));
   assert.equal(probe.streams.length,1);assert.equal(probe.streams[0].codec_name,'h264');assert.equal(probe.streams[0].nb_frames,'360');assert.equal(probe.streams[0].width,1280);assert.equal(probe.streams[0].height,720);assert.equal(Number(probe.format.duration),15);
   const frame=t=>execFileSync(ffmpeg,['-v','error','-ss',String(t),'-i',path,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-vf','crop=2:2:640:360','-threads','1','pipe:1']);
   return [frame(2),frame(12)];
  };
  const initial=await run(),before=await inspect(initial,'before');
  await attach(1,await make('green',8),'replacement');
  const updated=await run(),after=await inspect(updated,'after');
  assert.equal(updated.sourceAssets[0],initial.sourceAssets[0]);assert.notEqual(updated.sourceAssets[1],initial.sourceAssets[1]);assert.deepEqual(after[0],before[0]);assert.notDeepEqual(after[1],before[1]);assert.equal(compositions,2);
  consent=false;assert.deepEqual(await run(),{kind:'unresolved'});assert.equal(compositions,2);
  consent=true;objects.set(`${ownerId}/${jobId}/${job.shots[1].assetId}.mp4`,await make('white',8));
  assert.deepEqual(await run(),{kind:'unresolved'});assert.equal(compositions,2);
 }finally{await rm(dir,{recursive:true,force:true});}
});
