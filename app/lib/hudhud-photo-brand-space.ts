/** Client-only composition check for decorative HudHud brand placement.
 * Pure pixel data: never sends photographs, URLs, queries or audio to AI.
 * Conservative: no overlay when there is likely subject texture or text.
 */
export type HudHudBrandZone="top-right"|"bottom-right";
export type HudHudBrandPlacement={zone:HudHudBrandZone;tone:"dark"|"light";confidence:number};
export const HUDHUD_PHOTO_BRAND_DELAY_MS=1000;
export const HUDHUD_PHOTO_BRAND_MORPH_MS=1000;
export const HUDHUD_PHOTO_BRAND_FADE_MS=1500;

/** Candidate positions avoid photo source credits near the upper edge,
 * movie controls near the lower edge, and primary center-frame subjects. */
export const HUDHUD_PHOTO_SAFE_ZONES=[
 {zone:"top-right" as const,left:.59,right:.94,top:.22,bottom:.42},
 {zone:"bottom-right" as const,left:.59,right:.94,top:.56,bottom:.76},
];

export function hudHudChoosePhotoBrandZone(
 pixels:Uint8ClampedArray,width:number,height:number
):HudHudBrandPlacement|null{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<70||height<70||
    pixels.length<width*height*4)return null;
 const candidates:HudHudBrandPlacement[]=[];
 for(const region of HUDHUD_PHOTO_SAFE_ZONES){
  const x0=Math.ceil(width*region.left),x1=Math.floor(width*region.right);
  const y0=Math.ceil(height*region.top),y1=Math.floor(height*region.bottom);
  if(x1-x0<17||y1-y0<12)continue;
  let n=0,invalid=0,sum=0,sumSquares=0,adjacent=0,edges=0,bigEdges=0;
  let leftNeighbor=0,prevRow:number[]=[];
  for(let y=y0;y<=y1;y+=2){
   const row:number[]=[];let column=0;
   for(let x=x0;x<=x1;x+=2){
    const offset=(y*width+x)*4;
    const alpha=pixels[offset+3];
    if(alpha<248){invalid++;continue}
    const lum=.2126*pixels[offset]+.7152*pixels[offset+1]+.0722*pixels[offset+2];
    n++;sum+=lum;sumSquares+=lum*lum;
    if(column>0){
     const diff=Math.abs(lum-leftNeighbor);
     adjacent+=diff;edges+=diff>24?1:0;bigEdges+=diff>64?1:0;
    }
    if(prevRow[column]!==undefined){
     const diff=Math.abs(lum-prevRow[column]);
     adjacent+=diff;edges+=diff>24?1:0;bigEdges+=diff>64?1:0;
    }
    row[column]=lum;leftNeighbor=lum;column++;
   }
   prevRow=row;
  }
  if(n<125||invalid>n*.03)continue; // avoid letterboxing, not the photograph
  const mean=sum/n,spread=Math.sqrt(Math.max(0,sumSquares/n-mean*mean));
  const texture=adjacent/Math.max(1,n*1.8);
  const edgeRatio=edges/Math.max(1,n*1.8);
  const hardEdgeRatio=bigEdges/Math.max(1,n*1.8);
  // A smooth sky, wall, or background is allowed; typography, faces,
  // buildings and intricate patterns normally fail these tight thresholds.
  if(spread>27||texture>10.5||edgeRatio>.105||hardEdgeRatio>.029)continue;
  const confidence=Math.max(0,1-(spread/31+texture/13+edgeRatio/.12+hardEdgeRatio/.04)/4);
  if(confidence<.47)continue;
  candidates.push({zone:region.zone,tone:mean>143?"dark":"light",confidence});
 }
 // Prefer bottom when equally quiet, leaving the top-right photo credit alone.
 candidates.sort((a,b)=>b.confidence-a.confidence||
  (a.zone==="bottom-right"?-1:1));
 return candidates[0]||null;
}
/** Give CSS the correct source pixel composition under object-fit cover/
 * contain, without accidentally treating a white letterbox as blank photo. */
export function hudHudBrandDrawRect(
 srcWidth:number,srcHeight:number,dstWidth:number,dstHeight:number,fit:"cover"|"contain"
):{x:number;y:number;width:number;height:number}|null{
 if(Math.min(srcWidth,srcHeight,dstWidth,dstHeight)<=0)return null;
 const scale=fit==="cover"?Math.max(dstWidth/srcWidth,dstHeight/srcHeight):
  Math.min(dstWidth/srcWidth,dstHeight/srcHeight);
 const width=srcWidth*scale,height=srcHeight*scale;
 return {x:(dstWidth-width)/2,y:(dstHeight-height)/2,width,height};
}
