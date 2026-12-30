// Compare decoded AAC against the approved PCM timeline, not merely its volume.
// Small fixed alignment tolerance accommodates codec rounding, not scene drift.
export function hudHudNarrationMatches(expected,actual,offset){
 if(!Buffer.isBuffer(expected)||!Buffer.isBuffer(actual)||!Number.isSafeInteger(offset)||offset<0||expected.length%2||actual.length%2)return false;
 const count=expected.length/2;
 if(count===0||offset+count>actual.length/2)return false;
 const sample=(b,i)=>i>=0&&i<b.length/2?b.readInt16LE(i*2):0;
 let sawVoice=false;
 for(let start=0;start<count;start+=6000){
  const end=Math.min(count,start+6000);let energy=0;
  for(let i=start;i<end;i++)energy+=sample(expected,i)**2;
  if(energy/(end-start)<=100){
   // Reject sustained unapproved sound inside an expected quiet window.
   // Allow 20 ms at each boundary for AAC pre/post ringing; do not treat
   // every tiny codec residual as an unexpected narration segment.
   const from=start+480,to=end-480;
   if(to>from){let residual=0;for(let i=from;i<to;i++)residual+=sample(actual,offset+i)**2;
    if(residual/(to-from)>4096)return false;}
   continue;
  }
  sawVoice=true;
  let best=0;
  for(let lag=-12;lag<=12;lag+=2){
   let xx=0,yy=0,xy=0;
   for(let i=start;i<end;i+=2){const x=sample(expected,i),y=sample(actual,offset+i+lag);xx+=x*x;yy+=y*y;xy+=x*y;}
   if(xx>0&&yy>0)best=Math.max(best,xy/Math.sqrt(xx*yy));
  }
  if(best<.5)return false;
 }
 return sawVoice;
}
