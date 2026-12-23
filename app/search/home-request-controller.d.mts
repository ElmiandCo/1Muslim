import type {HomeConversationAnchor} from "../lib/hudhud-conversation-metadata.mjs";
import type {HomeRequestActivityScope,HomeRequestActivityState,HomeRequestStatus} from "./home-request-activity.mjs";
export type HomeRequestTerminal=Exclude<HomeRequestStatus,"running">;
export type HomeRequestLease=Readonly<{id:string;finish:(status:HomeRequestTerminal)=>boolean}>;
export type HomeRequestController=Readonly<{begin:(eligible:boolean,anchor?:HomeConversationAnchor|null)=>HomeRequestLease|null;getSnapshot:()=>HomeRequestActivityState|null;close:()=>void}>;
export function createHomeRequestController(scope:HomeRequestActivityScope,options?:{onChange?:(state:HomeRequestActivityState|null)=>void;newId?:()=>string;now?:()=>number}):HomeRequestController|null;
