/** In-memory, short-lived handoff between first-party compass surfaces.
 * Never persists coordinates or uploads them. Browser permission is always
 * checked before an automatic location lookup; no new permission prompt. */
export type QiblaSessionLocation={latitude:number;longitude:number;accuracy:number};
export const QIBLA_LOCATION_TTL_MS=60_000;
let last:{coords:QiblaSessionLocation;at:number}|null=null;
export function rememberQiblaLocation(coords:QiblaSessionLocation,now=Date.now()){
 if(!Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude)||!Number.isFinite(coords.accuracy))return;
 last={coords:{...coords},at:now};
}
export function forgetQiblaLocation(){last=null}
export function recentQiblaLocation(now=Date.now()){
 return last&&now>=last.at&&now-last.at<=QIBLA_LOCATION_TTL_MS?{...last.coords}:null;
}
export async function qiblaLocationPermission(nav:Pick<Navigator,"permissions">):Promise<PermissionState|"unknown">{
 try{return nav.permissions?(await nav.permissions.query({name:"geolocation"})).state:"unknown"}
 catch{return "unknown"}
}
export function qiblaAutoLocationPolicy(permission:PermissionState|"unknown",cached:QiblaSessionLocation|null){
 if(permission==="denied"||permission==="prompt")return {cached:null,refresh:false};
 return {cached,refresh:permission==="granted"};
}
