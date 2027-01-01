import {privateObjectPath,PRIVATE_COLLECTION_BUCKET} from "../../app/lib/private-collection-media.mjs";
// Review-only server authorization contract. No route or service credential here.
// Use only with server-verified Auth and a service-only signer. Never log URLs.
// Signed URLs remain bearer capabilities until expiry; metadata checks do not revoke prior links.
export async function issuePrivateMediaLink({accessToken,itemId},deps){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 if(typeof accessToken!=="string"||!accessToken||typeof itemId!=="string"||!uuid.test(itemId))return null;
 const actor=await deps.verifyUser(accessToken);
 if(!actor||typeof actor.id!=="string"||!uuid.test(actor.id)||actor.is_anonymous===true)return null;
 // Adapter must query a trusted database, scoped to both ids, with deleted_at IS NULL.
 const row=await deps.findActiveItem(actor.id,itemId);
 if(!row||row.id!==itemId||row.owner_id!==actor.id||row.deleted_at!==null)return null;
 const path=privateObjectPath(actor.id,itemId,row.media_type);if(!path||row.object_path!==path)return null;
 // Fixed server policy; caller-supplied TTL, paths and owner are not used.
 const signedUrl=await deps.signObject(PRIVATE_COLLECTION_BUCKET,row.object_path,60);
 if(typeof signedUrl!=="string"||!signedUrl)return null;
 // Discard the capability if withdrawal/deletion became visible while signing.
 // This is not atomic with HTTP delivery; already issued links retain their TTL.
 const current=await deps.findActiveItem(actor.id,itemId);
 if(!current||current.id!==itemId||current.owner_id!==actor.id||current.deleted_at!==null||
    current.media_type!==row.media_type||current.object_path!==row.object_path)return null;
 return {signedUrl,expiresIn:60};
}

 // Recent active collection metadata only. The query must run with the
 // verified user's JWT (RLS), not a service-role bypass. No URLs are minted.
export async function listPrivateMedia({accessToken},deps){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 if(typeof accessToken!=='string'||!accessToken)return {kind:'unauthorized'};
 const actor=await deps.verifyUser(accessToken);
 if(!actor||typeof actor.id!=='string'||!uuid.test(actor.id)||actor.is_anonymous===true)return {kind:'unauthorized'};
 const rows=await deps.listActiveItems(actor.id,51);
 if(!Array.isArray(rows)||rows.length>51)throw Error('private-media-list-unavailable');
 const seen=new Set();
 const items=rows.map(row=>{
  if(!row||typeof row.id!=='string'||!uuid.test(row.id)||seen.has(row.id)||row.owner_id!==actor.id||
     row.deleted_at!==null||!privateObjectPath(actor.id,row.id,row.media_type)||
     row.object_path!==privateObjectPath(actor.id,row.id,row.media_type)||
     !Number.isSafeInteger(row.byte_count)||row.byte_count<1||row.byte_count>67108863||
     typeof row.created_at!=='string'||!Number.isFinite(Date.parse(row.created_at)))throw Error('private-media-list-unavailable');
  seen.add(row.id);
  return {id:row.id,mediaType:row.media_type,bytes:row.byte_count,createdAt:row.created_at,...(typeof row.display_name==='string'&&row.display_name.length<=112?{displayName:row.display_name}:{})};
 });
 return {kind:'list',items:items.slice(0,50),hasMore:items.length>50};
}
