// The pending node keeps its key (and decoded pixels) when promoted to current.
export type IdleReel={
 current:number;pending:number;decoded:boolean;failed:number[];manual:number;
};
export const emptyReel:IdleReel={current:-1,pending:-1,decoded:false,failed:[],manual:0};
export function settleCandidate(state:IdleReel,index:number,ready:boolean):IdleReel{
 if(index<0||state.pending!==index||state.decoded)return state;
 if(!ready)return {...state,pending:-1,failed:[...state.failed,index]};
 if(state.current<0)return {...state,current:index,pending:-1,manual:0};
 return {...state,decoded:true};
}
export function visibleArtwork(state:IdleReel,phase:string){
 return state.current>=0&&(phase==="show"||phase==="fade");
}
