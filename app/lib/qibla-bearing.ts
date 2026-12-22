/** Local geodesic and circular interpolation, shared with the existing Qibla dial. */
const MAKKAH={latitude:21.422487,longitude:39.826206};
export const wrapDirection=(degrees:number)=>((degrees%360)+360)%360;
export function bearingToKaaba(latitude:number,longitude:number){
 const rad=Math.PI/180,lat1=latitude*rad,lat2=MAKKAH.latitude*rad;
 const dLon=(MAKKAH.longitude-longitude)*rad;
 return wrapDirection(Math.atan2(Math.sin(dLon),Math.cos(lat1)*Math.tan(lat2)-Math.sin(lat1)*Math.cos(dLon))/rad);
}
export function nearestDirection(previous:number,next:number){
 return previous+((wrapDirection(next)-wrapDirection(previous)+540)%360)-180;
}
