/** General-purpose source-backed photo variety ordering.
 * Only reorders already-approved, relevance-checked pictures: it never adds
 * unrelated stock imagery, creates photos or rewrites attribution.
 * Named moments remain the top-priority candidate upstream.
 */
export function hudHudDiversePhotoSequence<T extends {title?:string}>(
 candidates:readonly T[],question:string,limit=8
):T[]{
 const max=Math.max(0,Math.min(20,Math.floor(limit)));
 if(max===0||!candidates.length)return [];
 const filler=new Set([
  "the","and","with","from","for","are","real","view","views","image",
  "images","photo","photos","picture","pictures","stock","art","close",
  "up","of","on","at","in","isolated","white","background","beautiful",
  "fresh","ripe","natural","portrait","color","colour","high","quality"
 ]);
 const singular=(word:string)=>word.endsWith("ies")?word.slice(0,-3)+"y":
  word.endsWith("s")&&!word.endsWith("ss")&&word.length>4?word.slice(0,-1):word;
 const terms=(text:string)=>new Set(
  (text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
   .match(/[a-z0-9]{3,}/g)||[]).map(singular).filter(word=>!filler.has(word))
 );
 const requested=terms(question);
 const distinctive=(title:string)=>new Set([...terms(title)].filter(token=>!requested.has(token)));
 const signature=candidates.map(item=>distinctive(item.title||""));
 const selected:number[]=[0],seen=new Set([0]);
 const similarity=(a:Set<string>,b:Set<string>)=>{
  if(!a.size||!b.size)return a.size===b.size?1:0;
  let shared=0;for(const term of a)if(b.has(term))shared++;
  return shared/Math.max(1,Math.min(a.size,b.size));
 };
 while(selected.length<Math.min(max,candidates.length)){
  let next=-1,best=Number.POSITIVE_INFINITY;
  for(let i=1;i<candidates.length;i++){
   if(seen.has(i))continue;
   let nearest=0;
   for(const chosen of selected)
    nearest=Math.max(nearest,similarity(signature[i],signature[chosen]));
   // Prefer genuinely different subjects, then original source ranking.
   const score=nearest*12+i*.03;
   if(score<best){best=score;next=i;}
  }
  if(next<0)break;
  seen.add(next);selected.push(next);
 }
 return selected.map(index=>candidates[index]);
}
