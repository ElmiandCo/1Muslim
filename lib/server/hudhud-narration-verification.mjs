// Compare decoded AAC against the approved PCM timeline, not merely its volume.
// Small fixed alignment tolerance accommodates codec rounding, not scene drift.
export function hudHudNarrationMatches(expected,actual,offset){
 if(!Buffer.isBuffer(expected)||!Buffer.isBuffer(actual)||!Number.isSafeInteger(offset)||offset<0||expected.length%2||actual.length%2)return false;
 const count=expected.length/2;
 const sample=(b,i)=>i>=0&&i<b.length/2?b.readInt16LE(i*2):0;
 let sawVoice=false;
 for(let start=0;start<count;start+=6000){
  const end=Math.min(count,start+6000);let energy=0;
  for(let i=start;i<end;i++)energy+=sample(expected,i)**2;
  if(energy/(end-start)<=100)continue;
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
