export type DailyRow={date:string;[key:string]:string|number|null};
export type DateRange={start:string;end:string};
export type Granularity="day"|"week"|"month";
export type Aggregation="sum"|"last";
export type Preset="Today"|"7D"|"14D"|"30D"|"90D"|"Month"|"Year"|"1Y"|"All";
export type ComparePoint=DateRange & {current:number|null;previous:number|null;previousStart:string;previousEnd:string};
export function dayNumber(value:string):number;
export function shiftDate(value:string,offset:number):string;
export function validRange(start:string,end:string):boolean;
export function presetRange(preset:Preset,today:string,earliest?:string):DateRange|null;
export function dateBuckets(start:string,end:string,granularity:Granularity):DateRange[];
export function summarize(rows:Map<string,DailyRow>,start:string,end:string,key:string,aggregation:Aggregation):number|null;
export function compareBuckets(rows:Map<string,DailyRow>,start:string,end:string,granularity:Granularity,key:string,aggregation:Aggregation,compare:boolean):ComparePoint[];
export function buildQuranTimeline(readings:readonly {verse_key:string;read_on:string}[],today:string,verseCounts:readonly number[],total:number):DailyRow[];

export function compareJourneyBuckets(rows:Map<string,DailyRow>,reference:Map<string,DailyRow>,start:string,end:string,granularity:Granularity,key:string,aggregation:Aggregation,currentStart:string,previousStart:string):ComparePoint[];
