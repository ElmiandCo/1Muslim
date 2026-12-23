export type HomeConversationLabel={title:string;category:string};
export type HomeConversationAnchor=HomeConversationLabel&{conversationId:string;turnId:number;messageId:number};
export function deriveHomeConversationLabel(subject:unknown,privateContext?:boolean):HomeConversationLabel;
export function decodeHomeConversationAnchor(value:unknown):HomeConversationAnchor|null;
export function resolveHomeConversationMessage<T extends {id:number;speaker:string;conversationId?:string;turnId?:number}>(entries:readonly T[],anchor:unknown):T|null;
