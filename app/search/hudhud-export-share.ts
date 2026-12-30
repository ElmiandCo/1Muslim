// The File is prepared before the click; no fetch or await may consume the
// user's transient activation before native share opens.
export function beginHudHudExportShare(nav: Pick<Navigator,"share"|"canShare">,file:File):Promise<"shared"|"cancelled"|"failed">|null{
 if(typeof nav.share!=="function"||typeof nav.canShare!=="function")return null;
 const data={files:[file]};
 try{if(!nav.canShare(data))return null;}catch{return null;}
 const failed=(error:unknown)=>error instanceof Error&&error.name==="AbortError"?"cancelled" as const:"failed" as const;
 try{return Promise.resolve(nav.share(data)).then(()=>"shared" as const,failed);}
 catch(error){return Promise.resolve(failed(error));}
}
