/** Original imaginary mosque-city scene. Coordinates in approximate metres. */
export const BOULEVARD={
 daylight:true,
 playerStart:{x:0,z:52},
 playBounds:{minX:-7.3,maxX:7.3,minZ:-140,maxZ:67},
 mosque:{x:0,z:-163},
 palmsPerSide:16,
 buildingsPerSide:12,
 paverRows:100,
 paverColumns:15,
 phoneDpr:1.3,
 desktopDpr:1.7,
 gravity:18,
 jumpSpeed:6.7,
 walkSpeed:3.8,
 runSpeed:6.1
} as const;
export function clampWalk(x:number,z:number){
 return {x:Math.min(BOULEVARD.playBounds.maxX,Math.max(BOULEVARD.playBounds.minX,x)),
         z:Math.min(BOULEVARD.playBounds.maxZ,Math.max(BOULEVARD.playBounds.minZ,z))};
}
