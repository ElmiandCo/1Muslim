export type QueuedReading={ownerId:string;journeyId:string;packetId:string;capturedAt:string;verses:string[]};
export type QueuedRestart={ownerId:string;expectedId:string;requestId:string};
export type JourneyStorage=Pick<Storage,"length"|"key"|"getItem"|"setItem"|"removeItem">;
export function enqueueReading(storage:JourneyStorage,packet:QueuedReading):QueuedReading;
export function pendingReadings(storage:JourneyStorage,ownerId:string):QueuedReading[];
export function acknowledgeReading(storage:JourneyStorage,ownerId:string,packet:QueuedReading,ack:{accepted:boolean;journey_id:string}):void;
export function pendingRestart(storage:JourneyStorage,ownerId:string,expectedId:string,requestId:string):QueuedRestart;
export function acknowledgeRestart(storage:JourneyStorage,ownerId:string,request:QueuedRestart,ack:{request_id:string}):void;
export function clearErasedOwnerQueue(storage:JourneyStorage,ownerId:string):void;

export function listPendingRestarts(storage:JourneyStorage,ownerId:string):QueuedRestart[];
