// Server-only status boundary; never call with browser-supplied provider responses.
// No download or storage occurs here. Only successful private ingestion + durable CAS may complete a shot.
export function classifyPilotStatus(job, context, result) {
 const unknown={kind:"unknown"};
 if(!job||job.cancelled||!context||job.ownerId!==context.ownerId||job.id!==context.jobId||job.revision!==context.revision||!Number.isInteger(context.shot)||context.shot<0||context.shot>1)return unknown;
 const attempt=job.shots?.[context.shot]?.attempt;
 if(attempt?.phase!=="running"||attempt.id!==context.attemptId||attempt.operation!==context.operation||typeof context.operation!=="string"||!/^[A-Za-z0-9_-]{1,160}$/.test(context.operation))return unknown;
 const meta=result?.providerMetadata?.gateway?.asyncJob;
 if(meta?.jobId!==context.operation)return unknown;
 if(result.status==="pending")return {kind:"pending"};
 if(result.status==="error")return {kind:"failed"};
 if(result.status!=="completed"||!Array.isArray(result.videos)||result.videos.length!==1)return unknown;
 const video=result.videos[0];
 if(!video||!["url","base64","binary"].includes(video.type))return unknown;
 // Only a private asset ingestion worker may consume video descriptors. Never return a provider token to the client.
 return {kind:"ingest",video};
}
