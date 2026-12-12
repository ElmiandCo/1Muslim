export type ResearchVertical="all"|"news"|"video";
export type ResearchSource={title:string;url:string;host:string};
export type ResearchTask={id:number;query:string;vertical:ResearchVertical;state:"searching"|"ready"|"empty"|"failed"|"cancelled";sources:ResearchSource[];partial?:boolean};
export type ResearchCommand={kind:"start";query:string;vertical:ResearchVertical}|{kind:"cancel"|"clear"|"status"|"invalid"};
export function parseParallelResearch(words:string):ResearchCommand|null;
export function createParallelResearch(onChange:(items:ResearchTask[])=>void,request:typeof fetch,timeoutMs?:number):{snapshot:()=>ResearchTask[];start:(query:string,vertical:ResearchVertical)=>"started"|"duplicate"|"full"|"invalid";cancel:()=>void;clear:()=>void;dispose:()=>void};
