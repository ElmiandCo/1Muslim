export const HOME_SKY_LINES:readonly (readonly number[])[];
export const HOME_SKY_VECTORS:readonly (readonly number[])[];
export function homeSkyPose(scrollY:number,viewportHeight:number):{yaw:number;tilt:number;near:number;middle:number;far:number};
export function projectHomeSky(vectors:readonly (readonly number[])[],yaw:number,tilt:number,width:number,height:number):{x:number;y:number;visible:boolean}[];
export function homeWaveEnergy(elapsed:number):number;
export function deformHomeStrand(path:string,tapX:number,tapY:number,energy:number):string;
