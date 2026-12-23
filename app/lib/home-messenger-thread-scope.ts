/** A fresh scope object invalidates requests even when a user reopens A after A→B→A. */
export type HomeThreadScope=Readonly<{conversationId:string|null}>;
export function createHomeThreadScope(conversationId:string|null):HomeThreadScope{return {conversationId}}
export function isCurrentHomeThreadScope(current:HomeThreadScope,request:HomeThreadScope){return request.conversationId!==null&&current===request}
/** A render must never show a row for a different selected conversation. */
export function homeVisibleMessages<T extends {conversation_id:string}>(rows:T[],selected:string|null):T[]{return selected?rows.filter(row=>row.conversation_id===selected):[]}
