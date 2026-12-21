// Review-only server authorization contract. No route or service credential here.
// Use only with server-verified Auth and a service-only signer. Never log URLs.
// Signed URLs remain bearer capabilities until expiry; metadata checks do not revoke prior links.
export async function issuePrivateMediaLink({accessToken,itemId},deps){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
 if(typeof accessToken!=="string"||!accessToken||typeof itemId!=="string"||!uuid.test(itemId))return null;
 const actor=await deps.verifyUser(accessToken);
 if(!actor||typeof actor.id!=="string"||!uuid.test(actor.id))return null;
 // Adapter must query a trusted database, scoped to both ids, with deleted_at IS NULL.
 const row=await deps.findActiveItem(actor.id,itemId);
 const extensions={"image/png":".png","image/jpeg":".jpg","video/mp4":".mp4"};
 if(!row||row.id!==itemId||row.owner_id!==actor.id||row.deleted_at!==null||!Object.hasOwn(extensions,row.media_type))return null;
 if(row.object_path!==actor.id+"/"+itemId+extensions[row.media_type])return null;
 // Fixed server policy; caller-supplied TTL, paths and owner are not used.
 const signedUrl=await deps.signObject("hudhud-private-collections",row.object_path,60);
 if(typeof signedUrl!=="string"||!signedUrl)return null;
 return {signedUrl,expiresIn:60};
}
