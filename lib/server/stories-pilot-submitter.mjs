import {storiesPilotStore} from './stories-pilot-store.mjs';
import {storiesPilotJournal} from './stories-pilot-journal.mjs';
import {storiesPilotSubmissionAuthorizer} from './stories-pilot-authorization.mjs';
import {atlasPilotReferenceOptions} from './stories-pilot-gateway.mjs';
import {atlasPolicy,atlasPromptAllowed,atlasReferenceDimensionsAllowed,probeAtlas,startAtlasPilot} from './stories-pilot-atlas.mjs';
import {submitAtlasPilotShot} from './stories-pilot-submit.mjs';

// Trusted server composition only; no route, grant provisioning or production activation.
// Policy must be operator-supplied, never request JSON. The durable RPC checks current grants.
export function createStoriesPilotSubmitter({db,verifiedOwnerId,policy,fetchImpl=fetch}={}){
 if(!db||typeof db.rpc!=='function'||typeof db.from!=='function'||typeof fetchImpl!=='function')throw Error('invalid-worker');
 const store=storiesPilotStore(db,verifiedOwnerId),journal=storiesPilotJournal(db,verifiedOwnerId);
 const authorize=storiesPilotSubmissionAuthorizer(db,verifiedOwnerId);
 const fixed=Object.freeze({
  provider:policy?.provider,providerApproved:policy?.providerApproved,enabled:policy?.enabled,
  syntheticOnly:policy?.syntheticOnly,referenceConsent:policy?.referenceConsent,
  temporaryProviderMediaConsent:policy?.temporaryProviderMediaConsent,pilotSpendApproved:policy?.pilotSpendApproved,
  tariffCentsPerSecond:policy?.tariffCentsPerSecond,maxAuthorizedCents:policy?.maxAuthorizedCents
 });
 const deps={store,journal,authorize,preflight:(job,shot,prepared,p)=>{
   const options=atlasPilotReferenceOptions(job,shot,prepared,p);
   return options&&atlasPromptAllowed(options.prompt)&&atlasReferenceDimensionsAllowed(Buffer.from(options.inputReferences[0].data,'base64'))?options:null;
  },
  probe:minimumCents=>probeAtlas({fetchImpl,minimumCents}),
  submit:(job,shot,prepared,p,{authorize:guard})=>startAtlasPilot(job,shot,prepared,p,{fetchImpl,authorize:guard,uploadJournal:{begin:journal.beginUpload,record:journal.recordUpload}})
 };
 return async(event,prepared)=>{
  if(event?.ownerId!==verifiedOwnerId||!atlasPolicy(fixed)||fixed.maxAuthorizedCents>500)return {kind:'blocked'};
  return submitAtlasPilotShot(deps,event,prepared,fixed);
 };
}
