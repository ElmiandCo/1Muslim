/** Three stable detents for the earlier speech shelf. No page scrolling. */
export const HUDHUD_SHELF_SWIPE_THRESHOLD=52;
export function hudHudSpeechShelfNext(current,deltaY,threshold=HUDHUD_SHELF_SWIPE_THRESHOLD){
 const order=["hidden","half","full"];
 const index=order.indexOf(current);
 if(index<0||!Number.isFinite(deltaY)||Math.abs(deltaY)<threshold)return index<0?"half":current;
 return order[Math.max(0,Math.min(2,index+(deltaY<0?1:-1)))];
}
export function hudHudSpeechShelfHeight(startHeight,deltaY,parentHeight){
 if(![startHeight,deltaY,parentHeight].every(Number.isFinite))return 0;
 return Math.max(28,Math.min(Math.max(28,parentHeight),Math.round(startHeight-deltaY)));
}
