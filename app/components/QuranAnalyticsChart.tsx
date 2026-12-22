"use client";
import {useMemo} from "react";
import AnalyticsTimeline,{type TimelineMetric} from "./AnalyticsTimeline";
import {buildQuranTimeline,type Preset} from "../lib/interactive-chart-data.mjs";
import {QURAN_TOTAL_VERSES,QURAN_VERSE_COUNTS,type QuranReading} from "../lib/quran-analytics-data";
const metrics:TimelineMetric[]=[
 {key:"completion",label:"Qur’an completion",aggregation:"last",format:"percent",kind:"line",ceiling:100},
 {key:"unique",label:"Unique verses logged",aggregation:"last",format:"integer",kind:"line",ceiling:QURAN_TOTAL_VERSES},
 {key:"visits",label:"Verse visits",aggregation:"sum",format:"integer",kind:"bar"},
 {key:"newVerses",label:"New distinct verses",aggregation:"sum",format:"integer",kind:"bar"}
];
export default function QuranAnalyticsChart({readings,today,compact=false,loading=false,initialMetric="completion",initialPreset="30D"}:{readings:QuranReading[];today:string;compact?:boolean;loading?:boolean;initialMetric?:string;initialPreset?:Preset}){
 const rows=useMemo(()=>buildQuranTimeline(readings,today,QURAN_VERSE_COUNTS,QURAN_TOTAL_VERSES),[readings,today]);
 return <AnalyticsTimeline rows={rows} metrics={metrics} today={today} initialMetric={initialMetric} initialPreset={initialPreset} compact={compact} loading={loading} source={"Saved Qur’an reading events · unique verses / total "+QURAN_TOTAL_VERSES.toLocaleString("en-US")+"; visits count distinct verses per recorded day"}/>;
}
