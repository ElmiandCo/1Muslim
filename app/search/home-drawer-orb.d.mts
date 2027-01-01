export type DrawerOrbPoint={x:number;y:number;r:number;t?:number};
export type DrawerOrbBox={left:number;top:number;right:number;bottom:number;width?:number;height?:number};
export declare function readDrawerOrbPose(transform:string,plane:{left:number;top:number;width:number;height:number}):DrawerOrbPoint|null;
export declare function planDrawerOrbPath(from:DrawerOrbPoint,to:DrawerOrbPoint,panel:DrawerOrbBox,viewport:DrawerOrbBox):(DrawerOrbPoint&{t:number})[];
export declare function sampleDrawerOrbPath(path:(DrawerOrbPoint&{t:number})[],fraction:number):DrawerOrbPoint;
export declare function reverseDrawerOrbPath(path:(DrawerOrbPoint&{t:number})[]):(DrawerOrbPoint&{t:number})[];
export declare function mountDrawerOrbFlight(args:{root:HTMLElement;target:HTMLButtonElement;panel:HTMLElement;isBlocked:()=>boolean}):{close:()=>void;dispose:()=>void};
