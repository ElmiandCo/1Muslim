export type HomeMediaScope={turn:string;subject:string;scene:string};
export type EmptyMediaMode="inactive"|"center"|"current"|"retained";
export type HomeMediaCandidate={scope:HomeMediaScope;verified:boolean;decoded:boolean;readyToPaint:boolean};
export type HomeRetainedMedia={scope:HomeMediaScope;verified:boolean;decoded:boolean;painted:boolean;validatedFor:HomeMediaScope};
export type HomeMediaBox={left:number;right:number;top:number;bottom:number};
export function resolveEmptyMedia(input:{scope:HomeMediaScope|null;eligible:boolean;current?:HomeMediaCandidate|null;retained?:HomeRetainedMedia|null}):EmptyMediaMode;
export function emptyMediaCenter(input:{mode:EmptyMediaMode;media:HomeMediaBox;visible:HomeMediaBox;radius:number;elapsedMs?:number;reducedMotion?:boolean;placementAllowed?:boolean;blocked?:HomeMediaBox[]}):{x:number;y:number}|null;
