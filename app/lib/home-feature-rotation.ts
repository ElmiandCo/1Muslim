/** A shared, wall-clock half-hour editorial feature slot.
 * All home cards keep their category; only their visual selection changes.
 * Clock-aligned rotation avoids resetting to the first feature on refresh.
 */
export const HOME_FEATURE_ROTATION_MS=30*60*1000;
export const homeFeatureSlot=(now:number)=>Math.floor(Math.max(0,now)/HOME_FEATURE_ROTATION_MS);
export const homeFeatureNextTick=(now:number)=>HOME_FEATURE_ROTATION_MS-Math.max(0,now)%HOME_FEATURE_ROTATION_MS+35;
export function homeFeatureIndex(slot:number,count:number,salt=0):number{
 if(!Number.isFinite(count)||count<=0)return 0;
 return ((Math.floor(slot)+Math.floor(salt))%count+count)%count;
}
