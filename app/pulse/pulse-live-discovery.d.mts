export function pulseSearchScore(query:string,fields:readonly string[]):number;
export function pulseDiscoveryStep(current:readonly string[],desired:readonly string[]):{kind:"remove";id:string}|{kind:"add";id:string;index:number}|{kind:"stable"};
export function pulseScrollReveal(state:{anchor:number;revealed:boolean},position:number):{anchor:number;revealed:boolean};

export function pulseApplySavedEdit<T extends {id:string}>(post:T,patch:Partial<T>&{id:string}):T;
