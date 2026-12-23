import type {HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";
export type HomeRequestStatus="running"|"completed"|"failed"|"cancelled";
export type HomeRequestActivityScope={sessionId:string;ownerId:string|null;historyConsent?:boolean};
export type HomeRequestActivityRow={id:string;sequence:number;status:HomeRequestStatus;startedAt:number;updatedAt:number;anchor?:HomeConversationAnchor};
export type HomeRequestActivityState={sessionId:string;ownerId:string|null;retainHistory:boolean;lastSequence:number;rows:HomeRequestActivityRow[]};
export type HomeRequestActivityEvent={sessionId:string;ownerId:string|null;id:string;sequence:number;status:HomeRequestStatus;at:number;anchor?:HomeConversationAnchor|null};
export function createHomeRequestActivity(scope:HomeRequestActivityScope):HomeRequestActivityState|null;
export function applyHomeRequestActivity(state:HomeRequestActivityState|null,event:HomeRequestActivityEvent):HomeRequestActivityState|null;
export function visibleHomeRequestActivity(state:HomeRequestActivityState|null|undefined,ownerId:string|null,sessionId:string|undefined):HomeRequestActivityRow[];
