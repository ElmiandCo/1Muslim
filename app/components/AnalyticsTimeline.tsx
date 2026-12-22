"use client";
import {useEffect,useId,useMemo,useRef,useState,type PointerEvent} from "react";
import {compareBuckets,dayNumber,presetRange,validRange,shiftDate,summarize,type DailyRow,type DateRange,type Granularity,type Aggregation,type Preset} from "../lib/interactive-chart-data.mjs";
import styles from "./AnalyticsTimeline.module.css";

export type TimelineMetric={key:string;label:string;aggregation:Aggregation;format:"percent"|"integer"|"decimal";kind:"line"|"bar";ceiling?:number};
const presets:Preset[]=["Today","7D","14D","30D","90D","Month","Year","1Y","All"];
const dateText=(value:string,full=false)=>new Intl.DateTimeFormat("en-US",full?{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}:{month:"short",day:"numeric",timeZone:"UTC"}).format(new Date(value+"T00:00:00Z"));
const windowText=(start:string,end:string)=>start===end?dateText(start,true):dateText(start,true)+" – "+dateText(end,true);
const fmt=(value:number|null,metric:TimelineMetric,axis=false)=>value===null?"Not available":metric.format==="percent"?value.toLocaleString("en-US",{maximumFractionDigits:2})+"%":value.toLocaleString("en-US",{maximumFractionDigits:metric.format==="integer"&&!axis?0:2});
type JourneyReference={rows:DailyRow[];currentStart:string;previousStart:string};
export default function AnalyticsTimeline({rows,metrics,initialMetric,initialPreset="30D",today,source,compact=false,loading=false,previousJourney}:{rows:DailyRow[];metrics:TimelineMetric[];initialMetric?:string;initialPreset?:Preset;today:string;source:string;compact?:boolean;loading?:boolean;previousJourney?:JourneyReference}){
 const id=useId(),graphRef=useRef<HTMLDivElement>(null);
 const data=useMemo(()=>new Map(rows.filter(r=>Number.isFinite(dayNumber(r.date))&&r.date<=today).map(r=>[r.date,r])),[rows,today]);
 const earliest=useMemo(()=>[...data.keys()].sort()[0],[data]);
 const [metricKey,setMetricKey]=useState(initialMetric||metrics[0]?.key||"");
 const metric=metrics.find(m=>m.key===metricKey)||metrics[0];
 const [preset,setPreset]=useState<Preset|"Custom">(initialPreset);
 const [custom,setCustom]=useState<DateRange|null>(null);
 const [draftStart,setDraftStart]=useState(""),[draftEnd,setDraftEnd]=useState("");
 const [customOpen,setCustomOpen]=useState(false);
 const [compareMode,setCompareMode]=useState<"off"|"period"|"journey">(previousJourney?"journey":"off");
 const journeyCompare=compareMode==="journey"&&!!previousJourney,compare=compareMode==="period"||journeyCompare;
 const reference=useMemo(()=>new Map((previousJourney?.rows||[]).map(r=>[r.date,r])),[previousJourney?.rows]);
 const [granularity,setGranularity]=useState<Granularity>("day");
 const [selection,setSelection]=useState<string|null>(null);
 const [width,setWidth]=useState(320),[tableOpen,setTableOpen]=useState(false),[tablePage,setTablePage]=useState(0);
 useEffect(()=>{
  const el=graphRef.current;if(!el)return;
  const measure=()=>setWidth(Math.max(240,Math.round(el.clientWidth)));
  measure();if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",measure);return()=>window.removeEventListener("resize",measure)}
  const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect();
 },[]);
 const baseRange=preset==="Custom"?custom:presetRange(preset,today,earliest);
 const range=baseRange&&journeyCompare&&previousJourney?{start:baseRange.start<previousJourney.currentStart?previousJourney.currentStart:baseRange.start,end:baseRange.end}:baseRange;
 const points=useMemo(()=>{
  if(!range||!metric||!validRange(range.start,range.end))return [];
  const current=compareBuckets(data,range.start,range.end,granularity,metric.key,metric.aggregation,compareMode==="period");
  if(!journeyCompare||!previousJourney)return current;
  const offset=dayNumber(previousJourney.previousStart)-dayNumber(previousJourney.currentStart);
  return current.map(p=>{const previousStart=shiftDate(p.start,offset),previousEnd=shiftDate(p.end,offset);return {...p,previousStart,previousEnd,previous:summarize(reference,previousStart,previousEnd,metric.key,metric.aggregation)};});
 },[data,range?.start,range?.end,granularity,metric?.key,metric?.aggregation,compareMode,journeyCompare,previousJourney,reference]);
 const index=points.findIndex(p=>p.start===selection);
 const selectedIndex=index>=0?index:Math.max(0,points.length-1);
 const selected=points[selectedIndex];
 const hasData=points.some(p=>p.current!==null||compare&&p.previous!==null);
 const resetSelection=()=>{setSelection(null);setTablePage(0)};
 const choose=(p:Preset)=>{setPreset(p);setCustomOpen(false);resetSelection()};
 const startCustom=()=>{setDraftStart(range?.start||today);setDraftEnd(range?.end||today);setCustomOpen(v=>!v)};
 const customValid=validRange(draftStart,draftEnd)&&draftEnd<=today;
 const apply=()=>{if(!customValid)return;setCustom({start:draftStart,end:draftEnd});setPreset("Custom");setCustomOpen(false);resetSelection()};
 const H=compact?184:258,L=width<390?43:55,R=15,T=17,B=34,PW=width-L-R,PH=H-T-B;
 let highest=0,lowest=0;
 for(const p of points){for(const v of [p.current,compare?p.previous:null]){if(v!==null){highest=Math.max(highest,v);lowest=Math.min(lowest,v)}}}
 const baseStep=Math.pow(10,Math.floor(Math.log10(Math.max(1e-6,(highest-lowest)/4||1))));
 const top=Math.max(metric?.format==="integer"?1:.01,Math.ceil(highest/baseStep)*baseStep,baseStep);
 const max=metric?.ceiling!==undefined?Math.max(highest,Math.min(metric.ceiling,top)):top;
 const min=Math.floor(lowest/baseStep)*baseStep;
 const y=(v:number)=>T+PH*(max-v)/(max-min||1);
 const bar=metric?.kind==="bar",x=(i:number)=>bar?L+(i+.5)*PW/Math.max(1,points.length):L+i*PW/Math.max(1,points.length-1)+(points.length===1?PW/2:0);
 const path=(key:"current"|"previous")=>{let open=false,out="";points.forEach((p,i)=>{const v=p[key];if(v===null){open=false;return}out+=(open?"L":"M")+x(i).toFixed(2)+" "+y(v).toFixed(2)+" ";open=true});return out};
 const selectPoint=(i:number)=>{const p=points[Math.max(0,Math.min(points.length-1,i))];if(p)setSelection(p.start)};
 const inspect=(event:PointerEvent<SVGSVGElement>)=>{const rect=event.currentTarget.getBoundingClientRect();if(!rect.width||!points.length)return;const position=(event.clientX-rect.left)*width/rect.width;const fraction=Math.max(0,Math.min(1,(position-L)/PW));selectPoint(bar?Math.floor(fraction*points.length):Math.round(fraction*(points.length-1)))};
 const tickIndexes=Array.from(new Set([0,Math.round((points.length-1)/2),points.length-1].filter(i=>i>=0)));
 const pageSize=30,pageCount=Math.max(1,Math.ceil(points.length/pageSize)),page=Math.min(tablePage,pageCount-1);
 const delta=selected&&selected.current!==null&&selected.previous!==null?selected.current-selected.previous:null;
 if(!metric)return null;
 return <section className={styles.root} data-compact={compact?"true":"false"} aria-label="Interactive analytics chart" onTouchStart={e=>e.stopPropagation()} onTouchEnd={e=>e.stopPropagation()} onTouchCancel={e=>e.stopPropagation()}>
  <div className={styles.top}><div><span className={styles.kicker}>INTERACTIVE ANALYTICS</span><h4>{metric.label}</h4><p>{range?windowText(range.start,range.end):"Select a valid date range"}</p></div>
   <div className={styles.metricSelect}><label htmlFor={id+"-metric"}>Metric</label><select id={id+"-metric"} value={metric.key} onChange={e=>{setMetricKey(e.target.value);resetSelection()}}>{metrics.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select></div>
  </div>
  <div className={styles.controls}>
   <div className={styles.ranges} role="group" aria-label="Date range">{presets.map(p=><button type="button" key={p} aria-pressed={preset===p} disabled={p==="All"&&!earliest} onClick={()=>choose(p)}>{p}</button>)}<button type="button" aria-expanded={customOpen} aria-pressed={preset==="Custom"} onClick={startCustom}>Custom</button></div>
   <div className={styles.options}><label>Group by <select value={granularity} onChange={e=>{setGranularity(e.target.value as Granularity);resetSelection()}}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></select></label><button type="button" aria-pressed={compareMode==="period"} onClick={()=>{setCompareMode(v=>v==="period"?"off":"period");resetSelection()}}>Compare previous period {compareMode==="period"?"✓":"+"}</button>{previousJourney&&<button type="button" aria-pressed={journeyCompare} onClick={()=>{setCompareMode(v=>v==="journey"?"off":"journey");resetSelection()}}>Compare previous journey {journeyCompare?"✓":"+"}</button>}</div>
  </div>
  {customOpen&&<div className={styles.calendar}><label>From<input aria-label="Start date" type="date" value={draftStart} max={draftEnd||today} onChange={e=>setDraftStart(e.target.value)}/></label><label>To<input aria-label="End date" type="date" value={draftEnd} min={draftStart||undefined} max={today} onChange={e=>setDraftEnd(e.target.value)}/></label><button type="button" disabled={!customValid} onClick={apply}>Apply range</button>{!customValid&&<small role="status">Choose a valid inclusive range ending today or earlier (up to 20,000 days).</small>}</div>}
  <div className={styles.summary} aria-live="polite"><div><small>{selected?(journeyCompare&&previousJourney?"Day "+(dayNumber(selected.start)-dayNumber(previousJourney.currentStart)+1)+" · ":"")+windowText(selected.start,selected.end):"Selected period"}</small><strong>{loading?"Loading…":fmt(selected?.current??null,metric)}</strong></div>{compare&&<div><small>{selected?windowText(selected.previousStart,selected.previousEnd):"Previous period"}</small><strong>{fmt(selected?.previous??null,metric)}</strong>{delta!==null&&<span>{delta>0?"+":""}{fmt(delta,metric)}{metric.format==="percent"?" difference (percentage points)":" difference"}</span>}</div>}</div>
  <div ref={graphRef} className={styles.graph}>
   {loading?<p className={styles.empty} role="status">Loading saved data…</p>:!hasData?<p className={styles.empty} role="status">No recorded data is available for this range.</p>:<svg viewBox={"0 0 "+width+" "+H} width="100%" height={H} role="img" tabIndex={0} aria-label={metric.label+". Tap or drag horizontally to inspect. Arrow keys, Home and End select dates."} onPointerDown={inspect} onPointerMove={e=>{if(e.pointerType==="mouse"||e.buttons===1||e.pointerType==="touch"&&e.pressure>0)inspect(e)}} onKeyDown={e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){e.preventDefault();e.stopPropagation();selectPoint(e.key==="Home"?0:e.key==="End"?points.length-1:selectedIndex+(e.key==="ArrowRight"?1:-1))}}}>
    {[0,.25,.5,.75,1].map(t=>{const v=min+(max-min)*t;return <g key={t}><line x1={L} x2={width-R} y1={y(v)} y2={y(v)} className={styles.grid}/><text x={L-7} y={y(v)+4} textAnchor="end" className={styles.axis}>{fmt(v,metric,true)}</text></g>})}
    {bar?points.map((p,i)=>{const cell=PW/Math.max(1,points.length),bw=Math.max(.35,Math.min(24,cell*(compare ? .36 : .68)));return <g key={p.start}>{p.current!==null&&<rect x={x(i)-(compare?bw: bw/2)} y={Math.min(y(p.current),y(0))} width={bw} height={Math.abs(y(p.current)-y(0))} rx={Math.min(3,bw/4)} className={styles.currentBar}/>} {compare&&p.previous!==null&&<rect x={x(i)} y={Math.min(y(p.previous),y(0))} width={bw} height={Math.abs(y(p.previous)-y(0))} rx={Math.min(3,bw/4)} className={styles.previousBar}/>}</g>}):<>{compare&&<path d={path("previous")} className={styles.previousLine}/>}<path d={path("current")} className={styles.currentLine}/>{points.length===1&&points[0].current!==null&&<circle cx={x(0)} cy={y(points[0].current)} r={4} className={styles.currentBar}/>}</>}
    {selected&&<g><line x1={x(selectedIndex)} x2={x(selectedIndex)} y1={T} y2={H-B} className={styles.cursor}/>{selected.current!==null&&<circle cx={x(selectedIndex)} cy={y(selected.current)} r={4.5} className={styles.currentDot}/>} {compare&&selected.previous!==null&&<circle cx={x(selectedIndex)} cy={y(selected.previous)} r={4.5} className={styles.previousDot}/>}</g>}
    {tickIndexes.map((i,j)=>points[i]&&<text key={i} x={points.length===1?x(i):j===0?L:j===tickIndexes.length-1?width-R:x(i)} y={H-9} textAnchor={points.length===1?"middle":j===0?"start":j===tickIndexes.length-1?"end":"middle"} className={styles.axis}>{journeyCompare&&previousJourney?"Day "+(dayNumber(points[i].start)-dayNumber(previousJourney.currentStart)+1):dateText(points[i].start)}</text>)}
   </svg>}
  </div>
  <div className={styles.legend}><span><i/>Current period</span>{compare&&<span><i className={styles.previousSwatch}/>{journeyCompare?"Previous journey · same elapsed days":"Previous equal-duration period"}</span>}<span className={styles.hint}>Tap or scrub to inspect</span></div>
  <p className={styles.source}>{source} · Calendar dates from recorded events; no activity inferred before available history. {range?.end===today?"Today may be incomplete. ":""}{earliest?"Available from "+dateText(earliest,true)+".":"No saved history yet."}{compare&&points.every(p=>p.previous===null)?" Earlier comparison data is unavailable.":""}</p>
  <button className={styles.tableToggle} type="button" aria-expanded={tableOpen} onClick={()=>setTableOpen(v=>!v)}>{tableOpen?"Hide data":"View exact data"}</button>
  {tableOpen&&<div className={styles.tableWrap}><table><caption>{metric.label} · {granularity} buckets</caption><thead><tr><th>Period</th><th>Value</th>{compare&&<><th>Previous dates</th><th>Previous value</th></>}</tr></thead><tbody>{points.slice(page*pageSize,(page+1)*pageSize).map(p=><tr key={p.start}><td>{windowText(p.start,p.end)}</td><td>{fmt(p.current,metric)}</td>{compare&&<><td>{windowText(p.previousStart,p.previousEnd)}</td><td>{fmt(p.previous,metric)}</td></>}</tr>)}</tbody></table><div className={styles.paging}><button type="button" disabled={page===0} onClick={()=>setTablePage(page-1)}>Previous</button><span>{page+1} of {pageCount}</span><button type="button" disabled={page+1>=pageCount} onClick={()=>setTablePage(page+1)}>Next</button></div></div>}
 </section>;
}
