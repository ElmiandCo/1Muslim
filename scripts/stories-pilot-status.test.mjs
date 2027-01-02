import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyPilotStatus} from '../lib/server/stories-pilot-status.mjs';
const fixture=()=>({job:{id:"job",ownerId:"owner",revision:4,cancelled:false,shots:[{attempt:{id:"attempt",operation:"job_gateway",phase:"running"}},{}]},context:{jobId:"job",ownerId:"owner",revision:4,shot:0,attemptId:"attempt",operation:"job_gateway"},result:{status:"completed",providerMetadata:{gateway:{asyncJob:{jobId:"job_gateway"}}},videos:[{type:"url",url:"https://example.invalid/private"}]}});
const cases=[
["pending is not completed",f=>{f.result.status="pending"},"pending"],
["terminal provider error",f=>{f.result.status="error"},"failed"],
["valid result requires ingestion not completion",f=>{},"ingest"],
["wrong operation",f=>{f.result.providerMetadata.gateway.asyncJob.jobId="other"},"unknown"],
["missing metadata",f=>{delete f.result.providerMetadata},"unknown"],
["cancelled job",f=>{f.job.cancelled=true},"unknown"],
["wrong owner",f=>{f.context.ownerId="other"},"unknown"],
["stale revision",f=>{f.job.revision++},"unknown"],
["stale attempt",f=>{f.job.shots[0].attempt.id="new"},"unknown"],
["wrong shot",f=>{f.context.shot=1},"unknown"],
["empty result",f=>{f.result.videos=[]},"unknown"],
["multiple results",f=>{f.result.videos.push(f.result.videos[0])},"unknown"],
["unexpected descriptor",f=>{f.result.videos[0].type="other"},"unknown"]
];
for(const [name,mutate,expected] of cases)test(name,()=>{const f=fixture();mutate(f);const v=classifyPilotStatus(f.job,f.context,f.result);assert.equal(v.kind,expected);if(expected!=='ingest')assert.deepEqual(v,{kind:expected});else assert.equal(v.video,f.result.videos[0]);});
