/** A fresh scope object invalidates requests even when a user reopens A after A→B→A. */
export type HomeThreadScope=Readonly<{conversationId:string|null}>;
export function createHomeThreadScope(conversationId:string|null):HomeThreadScope{return {conversationId}}
export function isCurrentHomeThreadScope(current:HomeThreadScope,request:HomeThreadScope){return request.conversationId!==null&&current===request}
/** A render must never show a row for a different selected conversation. */
export function homeVisibleMessages<T extends {conversation_id:string}>(rows:T[],selected:string|null):T[]{return selected?rows.filter(row=>row.conversation_id===selected):[]}

/** Viewer scope changes synchronously on auth events, even before React commits. */
export type HomeViewerScope=Readonly<{uid:string|null;epoch:number}>;
export function homeMemberId(user?:{id:string;is_anonymous?:boolean}|null):string|null{return user&&!user.is_anonymous?user.id:null}
export function advanceHomeViewerScope(current:HomeViewerScope,uid:string|null):HomeViewerScope{return current.uid===uid?current:{uid,epoch:current.epoch+1}}
export function isCurrentHomeViewerScope(current:HomeViewerScope,request:HomeViewerScope){return request.uid!==null&&current===request}

/** A verified missing/foreign member or explicit Auth denial revokes private cached state.
 * A transient transport/server error is not evidence of a changed account. */
export function homeViewerDenied(uid:string,user:{id:string;is_anonymous?:boolean}|null,error:{status?:number;code?:string;name?:string}|null):boolean{
 if(!error)return homeMemberId(user)!==uid;
 return error.status===401||error.status===403||error.name==="AuthSessionMissingError"||error.code==="session_not_found"||error.code==="refresh_token_not_found";
}
