"use client";
import {useMemo} from "react";
import AnalyticsTimeline,{type TimelineMetric} from "./AnalyticsTimeline";
import {buildQuranTimeline,type Preset} from "../lib/interactive-chart-data.mjs";
import {journeyMetrics} from "../lib/quran-journey-comparison.mjs";
import type {QuranSnapshot} from "../lib/quran-journey-runtime";
import {QURAN_TOTAL_VERSES,QURAN_VERSE_COUNTS,type QuranReading} from "../lib/quran-analytics-data";
const metrics:TimelineMetric[]=[
 {key:"completion",label:"Qur’an completion",aggregation:"last",format:"percent",kind:"line",ceiling:100},
 {key:"unique",label:"Unique verses logged",aggregation:"last",format:"integer",kind:"line",ceiling:QURAN_TOTAL_VERSES},
 {key:"visits",label:"Verse visits",aggregation:"sum",format:"integer",kind:"bar"},
 {key:"newVerses",label:"New distinct verses",aggregation:"sum",format:"integer",kind:"bar"}
];
export default function QuranAnalyticsChart({readings,today,compact=false,loading=false,initialMetric="completion",initialPreset="30D",journeySnapshot}:{readings:QuranReading[];today:string;compact?:boolean;loading?:boolean;initialMetric?:string;initialPreset?:Preset;journeySnapshot?:QuranSnapshot|null}){
 const run=journeySnapshot?.state.current,prior=journeySnapshot?.state.previous;
 const rows=useMemo(()=>run?journeyMetrics(run,readings,today,QURAN_VERSE_COUNTS):buildQuranTimeline(readings,today,QURAN_VERSE_COUNTS,QURAN_TOTAL_VERSES),[run,readings,today]);
 const reference=useMemo(()=>run&&prior&&journeySnapshot?{rows:journeyMetrics(prior,journeySnapshot.previousReadings,prior.ended_on||today,QURAN_VERSE_COUNTS),currentStart:run.started_on,previousStart:prior.started_on}:undefined,[run,prior,journeySnapshot?.previousReadings,today]);
 return <AnalyticsTimeline key={run?.id||"legacy"} rows={rows} metrics={metrics} today={today} initialMetric={initialMetric} initialPreset={reference?"All":initialPreset} compact={compact} loading={loading} previousJourney={reference} source={"Saved Qur’an reading events · "+(run?"Current journey, "+(run.date_basis==="utc"?"UTC dates":"historical recorded calendar dates")+". ":"Recorded calendar dates. ")+"Unique verses / total "+QURAN_TOTAL_VERSES.toLocaleString("en-US")+"; visits count distinct verses per recorded day"}/>;
}
