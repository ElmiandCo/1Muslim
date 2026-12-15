// Bounded, tab-local public research using the existing quota-protected search connector.
export function parseParallelResearch(words){
 const text=String(words||"").trim().replace(/^(?:hey\s+)?hud\s*hud[,:\s]+/i,"").replace(/^(?:(?:please|can you|could you|would you)\s+)+/i,"").replace(/[.!?]+$/,"").trim();
 if(/^(?:cancel|stop) (?:all )?(?:my |the )?background research$/i.test(text))return {kind:"cancel"};
 if(/^(?:show|clear) (?:my |the )?background research$/i.test(text))return {kind:/^clear/i.test(text)?"clear":"status"};
 if(/^(?:what are you working on|is (?:my |the )?background research ready)$/i.test(text))return {kind:"status"};
 const m=text.match(/^(research|look up|find (?:sources|news|videos) (?:for|about|on))\s+(.+?)\s+(?:in the background|while we (?:chat|talk))(?: please)?$/i);
 if(!m)return null;
 const query=m[2].trim().replace(/\s+/g," ");
 if(query.length<2||query.length>90)return {kind:"invalid"};
 return {kind:"start",query,vertical:/^find news/i.test(m[1])?"news":/^find videos/i.test(m[1])?"video":"all"};
}

export function createParallelResearch(onChange,request,timeoutMs=25000){
 let next=0,items=[];
 const active=new Map();
 const emit=()=>onChange(items.slice());
 function update(id,patch){items=items.map(item=>item.id===id?{...item,...patch}:item);emit()}
 function finish(id,patch){const run=active.get(id);if(!run)return;active.delete(id);clearTimeout(run.timer);update(id,patch)}
 function abort(id,state){const run=active.get(id);if(!run)return;active.delete(id);clearTimeout(run.timer);run.controller.abort();update(id,{state})}
 return {
  snapshot:()=>items.slice(),
  start(query,vertical){
   if(typeof query!=="string"||query.length<2||query.length>90||!["all","news","video"].includes(vertical))return "invalid";
   if(items.some(item=>item.state==="searching"&&item.query.toLowerCase()===query.toLowerCase()&&item.vertical===vertical))return "duplicate";
   if(active.size>=2)return "full";
   const id=++next,controller=new AbortController();
   const timer=setTimeout(()=>abort(id,"failed"),timeoutMs);active.set(id,{controller,timer});
   items=[{id,query,vertical,state:"searching",sources:[]},...items.filter(item=>item.state==="searching"),...items.filter(item=>item.state!=="searching")].slice(0,4);emit();
   void Promise.resolve().then(()=>request("/api/web-search?q="+encodeURIComponent(query)+"&type="+vertical,{signal:controller.signal,cache:"no-store",credentials:"same-origin"})).then(async response=>{
    if(!active.has(id))return;
    if(!response.ok)throw Error("Search unavailable");
    const data=await response.json();
    if(!active.has(id))return;
    if(typeof data?.query!=="string"||data.query.trim().replace(/\s+/g," ").toLowerCase()!==query.toLowerCase()||!Array.isArray(data.results))throw Error("Mismatched result");
    const seen=new Set(),sources=[];
    for(const entry of data.results){
     if(sources.length>=5)break;
     if(typeof entry?.title!=="string"||typeof entry.url!=="string")continue;
     let url;try{url=new URL(entry.url)}catch{continue}
     const title=entry.title.trim().slice(0,160);
     if(!title||url.protocol!=="https:"||url.username||url.password||seen.has(url.href))continue;
     seen.add(url.href);sources.push({title,url:url.href,host:url.hostname});
    }
    finish(id,{state:sources.length?"ready":"empty",sources,partial:data.partial===true});
   }).catch(()=>finish(id,{state:"failed"}));
   return "started";
  },
  cancel(){for(const id of [...active.keys()])abort(id,"cancelled")},
  clear(){items=items.filter(item=>item.state==="searching");emit()},
  dispose(){for(const run of active.values()){clearTimeout(run.timer);run.controller.abort()}active.clear();items=[]}
 };
}
