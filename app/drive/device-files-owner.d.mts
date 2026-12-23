export const DEVICE_FILES_REVOKED_EVENT:string;
export type DeviceFilesAccess={phase:"checking"|"ready"|"revoked";opened:boolean};
type Member={id:string;is_anonymous?:boolean}|null|undefined;
export function createDeviceFilesOwnerGuard(ownerId:string,onState:(state:DeviceFilesAccess)=>void,onRevoked:()=>void):{
 begin():number|null;
 resolve(ticket:number|null,user:Member):void;
 observe(event:string,user:Member):void;
 dispose():void;
};
