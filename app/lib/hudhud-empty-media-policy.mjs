/** Pure Home empty-media policy. Scope keys must be opaque, ephemeral identifiers.
 * The mounted stage owns verification, decode, paint and same-subject revalidation.
 * This helper does not load media, move the orb, or change playback/consent.
 */
function validScope(s){return Boolean(s&&["turn","subject","scene"].every(k=>typeof s[k]==="string"&&s[k].length>0))}
function sameScope(a,b){return validScope(a)&&validScope(b)&&a.turn===b.turn&&a.subject===b.subject&&a.scene===b.scene}
export function resolveEmptyMedia({scope,eligible,current,retained}){
 if(eligible!==true||!validScope(scope))return "inactive";
 if(current?.verified===true&&current.decoded===true&&current.readyToPaint===true&&sameScope(current.scope,scope))return "current";
 // Retention is a separate, explicitly revalidated already-painted frame.
 // A late decode cannot designate itself a retained frame.
 if(retained?.verified===true&&retained.decoded===true&&retained.painted===true&&validScope(retained.scope)&&retained.scope.subject===scope.subject&&sameScope(retained.validatedFor,scope))return "retained";
 return "center";
}
export function emptyMediaCenter({mode,media,visible,radius,elapsedMs=0,reducedMotion=false,placementAllowed=false,blocked=[]}){
 if(mode!=="center"||placementAllowed!==true||!Number.isFinite(radius)||radius<0)return null;
 const valid=b=>Boolean(b&&[b.left,b.right,b.top,b.bottom].every(Number.isFinite)&&b.left<b.right&&b.top<b.bottom);
 if(!valid(media)||!valid(visible))return null;
 const x=(media.left+media.right)/2,y=(media.top+media.bottom)/2;
 const bounds={left:Math.max(media.left,visible.left),right:Math.min(media.right,visible.right),top:Math.max(media.top,visible.top),bottom:Math.min(media.bottom,visible.bottom)};
 // If the center cannot fit, preserve the user's accessible ordinary flight
 // rather than forcing the orb outside the viewport or on top of a control.
 const gap=Math.min(x-bounds.left,bounds.right-x,y-bounds.top,bounds.bottom-y)-radius;
 if(gap<0||!Number.isFinite(gap))return null;
 const clearance=b=>Math.hypot(Math.max(b.left-x,x-b.right,0),Math.max(b.top-y,y-b.bottom,0));
 for(const b of blocked)if(valid(b)&&clearance(b)<radius)return null;
 const t=Number.isFinite(elapsedMs)?elapsedMs/1000:0;
 // Horizontal and vertical drift can peak together. Limit the vector's
 // length to the nearest control clearance, not just its horizontal axis.
 const amplitude=reducedMotion?0:Math.max(0,Math.min(4,gap,...blocked.filter(valid).map(b=>(clearance(b)-radius)/Math.hypot(1,.65))));
 return {x:x+amplitude*Math.sin(t*.8),y:y+amplitude*.65*Math.cos(t*.63)};
}

/** Advance the single existing flight position toward a scoped empty-pane
 * target. Retarget pane swaps from the actual position; never teleport or
 * advance through background-tab time. The stage, not this controller, owns
 * verified media readiness and the eventual reveal. */
export function advanceEmptyMediaFlight(previous,position,target,elapsedMs,reducedMotion=false){
 if(!target)return null;
 const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
 if(!valid(position)||!valid(target))return null;
 const delta=Number.isFinite(elapsedMs)?Math.max(0,Math.min(50,elapsedMs)):0;
 const changed=!previous||Math.hypot(previous.target.x-target.x,previous.target.y-target.y)>12;
 const leg=changed?{from:{...position},target:{...target},ms:0}:previous;
 const ms=reducedMotion?700:Math.min(700,leg.ms+delta);
 const t=ms/700,ease=t*t*(3-2*t);
 return {from:leg.from,target:leg.target,ms,position:{x:leg.from.x+(target.x-leg.from.x)*ease,y:leg.from.y+(target.y-leg.from.y)*ease}};
}

/** A committed turn/scene's opaque identity survives center -> verified-current.
 * Each publication has its own cleanup lease. No query or URL enters the DOM. */
let emptyMediaSignalSequence=0;
const emptyMediaScopes=new WeakMap(),rootPublications=new WeakMap(),panePublications=new WeakMap();
export function emptyMediaStageMatches(root,pane,scope,mode){
 const publication=root&&rootPublications.get(root);
 const owns=Boolean(publication&&publication.pane===pane&&panePublications.get(pane)===publication&&scope&&root&&pane&&root.isConnected!==false&&pane.isConnected!==false&&
  !pane.inert&&root.contains(pane)&&root.dataset.hudhudMediaScope===scope&&
  pane.dataset.hudhudEmptyMediaScope===scope);
 if(!owns)return false;
 // The exact renderer-published node can lose its decoded pixels between
 // React effects (source swap, error, unmount). Revoke that lease's current
 // readiness immediately, not just the exit path; the same scoped pane
 // becomes empty again. A late recovery needs a new verified publication.
 if(pane.dataset.hudhudEmptyMedia==="current"&&
  !validDecodedStageImage(pane,publication.evidence?.image,publication.evidence?.src)){
  publication.evidence=null;
  pane.dataset.hudhudEmptyMedia="center";
 }
 return pane.dataset.hudhudEmptyMedia===mode;
}
/** Select the authoritative mounted pane for this scene; caller checks pixels. */
export function findEmptyMediaStagePane(root,panes,scope,mode){
 const matches=panes.filter(pane=>emptyMediaStageMatches(root,pane,scope,mode));
 return matches.length===1?matches[0]:null;
}
export function publishEmptyMediaStageSignal(root,pane,mode,scopeKey,decodedMedia){
 if(!root||!pane||(mode!=="center"&&mode!=="current")||
  (mode==="current"&&!scopeKey)||root.isConnected===false||pane.isConnected===false||
  pane.inert||!root.contains(pane))return ()=>{};
 // The renderer owns relevance and must await the mounted decode. Capture
 // the existing single-hero node once at publication, just like the explicit
 // layered-renderer lease. Never silently substitute another node or source.
 const legacyImage=mode==="current"&&decodedMedia===undefined?
  pane.querySelector?.('img.shcPresentCurrent[data-ready="true"]'):null;
 const evidence=mode==="current"?(decodedMedia===undefined?
  {image:legacyImage,src:legacyImage?.currentSrc||legacyImage?.src}:
  {image:decodedMedia?.image,src:decodedMedia?.src}):null;
 if(mode==="current"&&!validDecodedStageImage(pane,evidence?.image,evidence?.src))mode="center";
 const identity=scopeKey??{};
 let token=emptyMediaScopes.get(identity);
 if(!token){token="hh-empty-"+(++emptyMediaSignalSequence).toString(36);emptyMediaScopes.set(identity,token)}
 // A pane swap can publish before the former effect cleans up. Revoke the
 // old lease synchronously so only one mounted pane can own this scope.
 const previousRoot=rootPublications.get(root),previousPane=panePublications.get(pane);
 previousRoot?.release();
 if(previousPane!==previousRoot)previousPane?.release();
 const publication={pane,evidence:mode==="current"?evidence:null,release:()=>{
  if(panePublications.get(pane)===publication){
   panePublications.delete(pane);
   delete pane.dataset.hudhudEmptyMediaScope;
   delete pane.dataset.hudhudEmptyMedia;
  }
  if(rootPublications.get(root)===publication){
   rootPublications.delete(root);
   delete root.dataset.hudhudMediaScope;
  }
 }};
 rootPublications.set(root,publication);panePublications.set(pane,publication);
 root.dataset.hudhudMediaScope=token;
 pane.dataset.hudhudEmptyMediaScope=token;
 pane.dataset.hudhudEmptyMedia=mode;
 return publication.release;
}
/** The initial shared single-photo lane owns exact decoded and painted
 * evidence. An uncertain existing visual is not empty; leave its ownership
 * with the existing media renderer until it can revalidate or clear it. */
export function singleHeroEmptyMode({eligible,verifiedDecoded,existingVisual}){
 if(eligible!==true)return "inactive";
 if(verifiedDecoded===true)return "current";
 if(existingVisual===true)return "inactive";
 return "center";
}

/** A decode, timeout or failure belongs to a particular committed image
 * attempt, not merely a repeated question/frame/URL. Ephemeral, local only. */
export function homePhotoAttemptMatches(active,captured,line,frameKey,src){
 return Boolean(active&&captured&&active===captured&&captured.line===line&&
  captured.frameKey===frameKey&&captured.src===src&&typeof src==="string"&&src.length>0);
}

/** Pick the nearest safe resting point outside the photo's protected center.
 * Prefer a fully off-photo point; use a safe edge only when needed. Never invent
 * a destination outside visible bounds, or displace the user's placement. */
export function emptyMediaExitTarget({position,media,other,visible,radius,blocked=[]}){
 const valid=b=>Boolean(b&&[b.left,b.right,b.top,b.bottom].every(Number.isFinite)&&b.left<b.right&&b.top<b.bottom);
 if(!position||![position.x,position.y,radius].every(Number.isFinite)||radius<=0||!valid(media)||!valid(visible))return null;
 const dx=(media.right-media.left)*.19,dy=(media.bottom-media.top)*.18;
 const protectedCenter={left:media.left+dx,right:media.right-dx,top:media.top+dy,bottom:media.bottom-dy};
 const obstacles=[protectedCenter,...blocked.filter(valid)];
 let best=null,bestDistance=Infinity,offPhoto=null,offPhotoDistance=Infinity;
 for(const pane of [media,other]){
  if(!valid(pane))continue;
  const left=Math.max(pane.left,visible.left)+radius,right=Math.min(pane.right,visible.right)-radius;
  const top=Math.max(pane.top,visible.top)+radius,bottom=Math.min(pane.bottom,visible.bottom)-radius;
  if(left>right||top>bottom)continue;
  for(const x of [left,(left+right)/2,right])for(const y of [top,(top+bottom)/2,bottom]){
   if(obstacles.some(o=>Math.hypot(Math.max(o.left-x,x-o.right,0),Math.max(o.top-y,y-o.bottom,0))<radius))continue;
   const distance=Math.hypot(x-position.x,y-position.y);
   // Prefer a fully off-photo resting point when the other pane has room.
   // Keep the safe-edge fallback if captions, controls or clipping leave no such point.
   const photoClearance=Math.hypot(Math.max(media.left-x,x-media.right,0),Math.max(media.top-y,y-media.bottom,0));
   if(photoClearance>=radius&&distance<offPhotoDistance){offPhoto={x,y};offPhotoDistance=distance}
   if(distance<bestDistance){best={x,y};bestDistance=distance}
  }
 }
 // The coarse grid can miss a clear corridor between caption/control
 // boxes. Only search the other pane when no fully off-photo grid point
 // exists; keep the existing safe-edge fallback and bound per-frame work.
 if(!offPhoto&&valid(other)){
  const left=Math.max(other.left,visible.left)+radius,right=Math.min(other.right,visible.right)-radius;
  const top=Math.max(other.top,visible.top)+radius,bottom=Math.min(other.bottom,visible.bottom)-radius;
  if(left<=right&&top<=bottom){
   const xs=[left,(left+right)/2,right],ys=[top,(top+bottom)/2,bottom];
   for(const o of obstacles){
    if(o.right+radius<left||o.left-radius>right||o.bottom+radius<top||o.top-radius>bottom)continue;
    for(const x of [o.left-radius,o.right+radius])if(x>=left&&x<=right)xs.push(x);
    for(const y of [o.top-radius,o.bottom+radius])if(y>=top&&y<=bottom)ys.push(y);
   }
   const near=(values,origin)=>[...new Set(values)].sort((a,b)=>Math.abs(a-origin)-Math.abs(b-origin)).slice(0,16);
   for(const x of near(xs,position.x))for(const y of near(ys,position.y)){
    const clearance=o=>Math.hypot(Math.max(o.left-x,x-o.right,0),Math.max(o.top-y,y-o.bottom,0));
    if(clearance(media)<radius||obstacles.some(o=>clearance(o)<radius))continue;
    const distance=Math.hypot(x-position.x,y-position.y);
    if(distance<offPhotoDistance){offPhoto={x,y};offPhotoDistance=distance}
   }
  }
 }
 return offPhoto??best;
}

/** A previous painted frame is only a transition candidate; it must still be
 * in the current subject/scene's approved source set. Revocation or changed
 * relevance must remove the actual outgoing URL, not just the incoming one. */
export function revalidateRetainedHeroPhoto(candidate,verifiedSources){
 return typeof candidate==="string"&&candidate.length>0&&verifiedSources.includes(candidate)?candidate:null;
}

/** Only a decoded, recorded hero in this exact answer and frame can fill a
 * transient selector gap. The caller supplies the presently approved URLs. */
export function retainScopedHeroPhoto(painted,line,frameKey,verifiedSources){
 return line&&painted?.line===line&&painted.frameKey===frameKey?
  revalidateRetainedHeroPhoto(painted.src,verifiedSources):null;
}

/** Retry stays available after a scoped decode failure exhausts the hero
 * candidates, even if the original answer still says it has a photo.
 * A retained picture or a replacement in flight is not an exhausted hero. */
export function singleHeroPhotoUnavailable({explicit,visual,preparing,hasCandidate,hasRetained,failedCount}){
 return explicit===true&&(visual==="unavailable"||
  (visual==="photo"&&!preparing&&!hasCandidate&&!hasRetained&&failedCount>0));
}

function validDecodedStageImage(pane,image,src){
 return Boolean(pane&&image&&image.isConnected&&pane.contains(image)&&
  image.dataset?.ready==="true"&&image.complete&&image.naturalWidth>0&&image.naturalHeight>0&&
  typeof src==="string"&&src.length>0&&(image.currentSrc||image.src)===src);
}
/** Read only the verified node/source captured at publication. A late or
 * replacement image cannot inherit that publication's readiness. */
export function getEmptyMediaStageImage(root,pane,scope){
 if(!emptyMediaStageMatches(root,pane,scope,"current"))return null;
 const evidence=rootPublications.get(root).evidence;
 return validDecodedStageImage(pane,evidence?.image,evidence?.src)?evidence.image:null;
}
/** Resume departure only for the same authoritative scene and decoded source. */
export function refreshEmptyMediaExit(root,panes,exit){
 if(!exit)return null;
 const pane=findEmptyMediaStagePane(root,panes,exit.scope,"current");
 const image=getEmptyMediaStageImage(root,pane,exit.scope);
 if(!image||(image.currentSrc||image.src)!==exit.src)return null;
 return pane===exit.pane&&image===exit.image?exit:{...exit,pane,image,leg:null};
}

/** The foreground, scoped presentation owns the orb before passive research.
 * The explicit cinema dock remains authoritative in its specialized view.
 * A background task keeps running; only its optional visual docking yields. */
export function selectEmptyMediaAwareDock(root,foregroundOwnsOrb){
 const cinema=root.querySelector('[data-cinema-dock="true"]');
 if(cinema)return cinema;
 return foregroundOwnsOrb?null:root.querySelector('[data-parallel-dock="true"]');
}

/** Position-only pane swaps do not necessarily trigger ResizeObserver. Read
 * the authoritative scope and pane layout before reusing cached flight boxes. */
export function emptyMediaGeometryKey(root,upper,lower){
 const scope=root.dataset.hudhudMediaScope;
 const mode=pane=>emptyMediaStageMatches(root,pane,scope,"center")?"center":
  emptyMediaStageMatches(root,pane,scope,"current")?"current":"";
 return JSON.stringify([root.dataset.mediaPane??"",scope??"",mode(upper),mode(lower)]);
}

/** Keep the ordinary flight exclusion over the authoritative current image,
 * including after the centered orb has finished its departure. Legacy
 * unscoped photos keep the existing upper-pane mask. */
export function scopedPhotoCenterMask(root,upper,lower,top,bottom,photo){
 const current=findEmptyMediaStagePane(root,[upper,lower],root.dataset.hudhudMediaScope,"current");
 if(!current&&!photo)return null;
 const box=current===lower?bottom:top;
 const dx=(box.right-box.left)*.19,dy=(box.bottom-box.top)*.18;
 return {left:box.left+dx,right:box.right-dx,top:box.top+dy,bottom:box.bottom-dy};
}
