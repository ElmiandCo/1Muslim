export const CARD_SIZE_LIMITS:{media:{min:number;max:number};details:{min:number;max:number};speech:{min:number;max:number}};
export function clamp(value:number,min:number,max:number):number;
export function pinchAxis(dx:number,dy:number):"vertical"|"horizontal"|null;
export function cardScrollWeight(rect:{top:number;bottom:number;height:number},viewportHeight:number):number;
export function scrollCardHeight(kind:"media"|"speech"|"details",weight:number,userHeight?:number):number;
export function resizedCardHeight(kind:"media"|"speech"|"details",startHeight:number,startSpan:number,currentSpan:number):number;
export function nextPhotoZoom(startScale:number,startDistance:number,currentDistance:number):number;
