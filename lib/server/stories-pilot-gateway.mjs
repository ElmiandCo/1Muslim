import {createHash} from 'node:crypto';

// Server-only SDK boundary for the silent synthetic pilot. No credentials, SDK upgrade,
// public URL or automatic retry. Call only after a durable claim has won the CAS.
// https://vercel.com/docs/ai-gateway/modalities/video-generation#start-and-status-calls
const MODEL='alibaba/wan-v2.7-r2v';
const token=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(s);
const sha256=s=>createHash('sha256').update(s).digest('hex');
const allowed=p=>p?.enabled===true&&p?.providerApproved===true&&p?.referenceConsent===true&&p?.syntheticOnly===true;

function pilotStartOptions(job,shotIndex,prepared,policy,maxBase64,maxSerialized){
 if(!allowed(policy)||!job||job.cancelled||!token(job.id)||!token(job.ownerId)||!Number.isInteger(shotIndex)||shotIndex<0||shotIndex>1||prepared?.ok!==true)return null;
 const shot=job.shots?.[shotIndex],attempt=shot?.attempt,input=prepared.shots?.[shotIndex],ref=job.reference;
 if(attempt?.phase!=='submitting'||!token(attempt.id)||!Number.isInteger(shot.seconds)||shot.seconds<2||shot.seconds>10||!Number.isSafeInteger(job.committedCents)||job.committedCents<shot.seconds*10||!Number.isSafeInteger(job.reservedCents)||job.reservedCents<=0||job.committedCents>job.reservedCents||job.reservedCents>policy.maxAuthorizedCents||!Number.isSafeInteger(policy.maxAuthorizedCents))return null;
 if(!ref||!prepared.reference||['characterId','version','sha256'].some(k=>prepared.reference[k]!==ref[k])||!/^[a-f0-9]{64}$/.test(ref.sha256??''))return null;
 if(input?.model!==MODEL||input.duration!==shot.seconds||input.resolution!=='1280x720'||input.aspectRatio!=='16:9'||input.n!==1||input.generateAudio!==false||typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>4700||input.inputReferences?.length!==1)return null;
 const image=input.inputReferences[0];
 if(image?.mediaType!=='image/webp'||typeof image.data!=='string'||image.data.length>maxBase64||!/^[A-Za-z0-9+/]+={0,2}$/.test(image.data))return null;
 const bytes=Buffer.from(image.data,'base64');
 if(bytes.toString('base64')!==image.data||sha256(bytes)!==ref.sha256)return null;
 // Explicitly rebuild allowlisted options: never forward arbitrary provider URLs/options.
 const options={model:MODEL,prompt:input.prompt,duration:shot.seconds,resolution:'1280x720',aspectRatio:'16:9',n:1,generateAudio:false,inputReferences:[{data:image.data,mediaType:'image/webp'}],providerOptions:{gateway:{only:['alibaba'],zeroDataRetention:true,disallowPromptTraining:true},alibaba:{ratio:'16:9',promptExtend:false}},headers:{'idempotency-key':sha256(JSON.stringify(['stories-pilot-v1',job.ownerId,job.id,shotIndex,attempt.id]))}};
 return Buffer.byteLength(JSON.stringify(options),'utf8')<=maxSerialized?options:null;
}

// Direct Atlas uploads the owned WebP as multipart bytes; the Gateway async JSON
// limit does not apply. Keep the existing saved portrait cap (262,500 bytes).
export function atlasPilotReferenceOptions(job,shotIndex,prepared,policy){
 if(policy?.provider!=='atlascloud')return null;
 return pilotStartOptions(job,shotIndex,prepared,policy,350000,360000);
}
export function gatewayPilotStartOptions(job,shotIndex,prepared,policy){
 return pilotStartOptions(job,shotIndex,prepared,policy,280*1024,280*1024);
}

// Gateway operations are objects, while the durable pilot state stores just the opaque job ID.
// Reject mismatched metadata rather than accidentally polling a different paid job.
export function gatewayPilotAccepted(result){
 const id=result?.operation?.gatewayJobId;
 const metadataId=result?.providerMetadata?.gateway?.asyncJob?.jobId;
 return token(id)&&(metadataId===undefined||metadataId===id)?id:null;
}
export function gatewayPilotStatusOptions(job,shotIndex){
 if(!job||job.cancelled||!Number.isInteger(shotIndex)||shotIndex<0||shotIndex>1)return null;
 const a=job.shots?.[shotIndex]?.attempt;
 return a?.phase==='running'&&token(a.operation)?{model:MODEL,operation:{gatewayJobId:a.operation}}:null;
}
