/** Pure Home card gesture and scroll-size math. UI code applies the results. */

export const CARD_SIZE_LIMITS={
 media:{min:188,max:560},
 details:{min:168,max:540},
 speech:{min:142,max:168}
};

export function clamp(value,min,max){
 return Math.min(max,Math.max(min,value));
}

/** Dominant separation decides the gesture. A tie stays undecided. */
export function pinchAxis(dx,dy){
 const ax=Math.abs(dx),ay=Math.abs(dy);
 if(ax<10&&ay<10)return null;
 if(ay>ax*1.08)return "vertical";
 if(ax>ay*1.08)return "horizontal";
 return null;
}

export function cardScrollWeight(rect,viewportHeight){
 const visible=Math.max(0,Math.min(rect.bottom,viewportHeight)-Math.max(rect.top,0));
 const ratio=clamp(visible/Math.max(1,rect.height),0,1);
 const center=(rect.top+rect.bottom)/2;
 const centerBias=1-clamp(Math.abs(center-viewportHeight/2)/Math.max(1,viewportHeight),0,1);
 return clamp(ratio*0.62+centerBias*0.38,0,1);
}

export function scrollCardHeight(kind,weight,userHeight){
 const limits=CARD_SIZE_LIMITS[kind];
 if(kind!=="speech"&&Number.isFinite(userHeight))return clamp(userHeight,limits.min,limits.max);
 const t=clamp(weight,0,1);
 if(kind==="speech")return Math.round(limits.min+(limits.max-limits.min)*t);
 if(kind==="media")return Math.round(236+(448-236)*t);
 return Math.round(210+(430-210)*t);
}

export function resizedCardHeight(kind,startHeight,startSpan,currentSpan){
 const limits=CARD_SIZE_LIMITS[kind];
 if(kind==="speech")return startHeight;
 const delta=currentSpan-startSpan;
 return Math.round(clamp(startHeight+delta,limits.min,limits.max));
}

export function nextPhotoZoom(startScale,startDistance,currentDistance){
 const ratio=currentDistance/Math.max(1,startDistance);
 return clamp(startScale*ratio,1,4);
}
