export type JourneyDates={started_on:string;ended_on:string|null};
export type JourneyReading={verse_key:string;read_on:string};
export type JourneyDay={elapsedDay:number;date:string;unique:number;completion:number;visits:number;newVerses:number};
export function journeyMetrics(run:JourneyDates|null,readings:readonly JourneyReading[],today:string,counts:readonly number[]):JourneyDay[];
export function compareJourneys(current:JourneyDates|null,currentEvents:readonly JourneyReading[],previous:JourneyDates|null,previousEvents:readonly JourneyReading[],today:string,counts:readonly number[]):{elapsedDay:number;current:JourneyDay|null;previous:JourneyDay|null}[];
