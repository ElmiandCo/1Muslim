/**
 * Pure, ephemeral layout planning for the existing Home speech canvas.
 * Keep original ASR word order; never synthesize or alter what was said.
 */
const trim=(value)=>String(value||"").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,"");
const connectors=new Set(["a","an","the","and","but","or","to","be","is","are","of","for","in","on","at","with","my","your"]);
const wordCost=(value)=>[...trim(value)].length+1;
const finishLine=(lines,line)=>{
 if(line.length)lines.push({key:line[0].id,words:[...line]});
 return [];
};
export function hudHudEditorialRows(tokens,maxRows=5){
 const rows=[];let line=[];let cost=0;let lastGroup=-1;
 for(const token of tokens||[]){
  const value=trim(token.text);
  if(!value)continue;
  const lower=value.toLocaleLowerCase();
  const spotlight=wordCost(value)>=9&&Number(token.importance)>=1&&!connectors.has(lower);
  const wasConnector=line.length===1&&connectors.has(trim(line[0].text).toLocaleLowerCase());
  const limit=19;
  if(line.length&&(
    token.group!==lastGroup||
    cost+wordCost(value)>limit||
    spotlight&&!wasConnector||
    /[.!?;]$/.test(line[line.length-1].text)
  )){
   line=finishLine(rows,line);cost=0;
  }
  line.push(token);cost+=wordCost(value);lastGroup=token.group;
  if(spotlight&&!wasConnector||/[.!?;]$/.test(token.text)){
   line=finishLine(rows,line);cost=0;
  }
 }
 finishLine(rows,line);
 if(!rows.length)return {page:0,rows:[],pageCount:0};
 const pageSize=Math.min(6,Math.max(2,Math.floor(Number(maxRows)||5)));
 const page=Math.floor((rows.length-1)/pageSize);
 // Keep the most recent full rows together when a new word or a resize
 // crosses a page boundary. Only retire rows that no longer fit.
 return {page,rows:rows.slice(-pageSize),pageCount:Math.ceil(rows.length/pageSize)};
}
export function hudHudEditorialTempo(addedWords,elapsedMs){
 if(addedWords<=0)return "slow";
 const perSecond=Math.max(0,addedWords)*1000/Math.max(80,elapsedMs);
 return perSecond>=4?"fast":perSecond>=2?"medium":"slow";
}
export function hudHudEditorialFadeMs(tempo){
 return tempo==="fast"?190:tempo==="medium"?300:470;
}
