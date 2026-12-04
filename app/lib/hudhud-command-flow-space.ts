/** Reserve just the visible white Command Center overhang, without
 * examining answer text, recording audio or changing a user's dragged card.
 */
export function hudHudCommandFlowSpace(cardBottom:number,followingTop:number,gap=18):number{
 if(!Number.isFinite(cardBottom)||!Number.isFinite(followingTop)||!Number.isFinite(gap))return 0;
 return Math.max(0,Math.ceil(cardBottom-followingTop+Math.max(0,gap)));
}

/** Minimum downward visual follow so the Command Center clears the transient
 * spoken-word bubble; only DOM rectangles are used, never transcript values.
 * The bubble itself stays capped and internally scrollable.
 */
export function hudHudSpeechFollowShift(speechBottom:number,naturalCardTop:number,gap=16):number{
 if(!Number.isFinite(speechBottom)||!Number.isFinite(naturalCardTop)||!Number.isFinite(gap))return 0;
 return Math.max(0,Math.ceil(speechBottom-naturalCardTop+Math.max(0,gap)));
}
