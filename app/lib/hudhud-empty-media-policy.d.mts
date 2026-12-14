export type HomeMediaScope={turn:string;subject:string;scene:string};
export type EmptyMediaMode="inactive"|"center"|"current"|"retained";
export type HomeMediaCandidate={scope:HomeMediaScope;verified:boolean;decoded:boolean;readyToPaint:boolean};
export type HomeRetainedMedia={scope:HomeMediaScope;verified:boolean;decoded:boolean;painted:boolean;validatedFor:HomeMediaScope};
export type HomeMediaBox={left:number;right:number;top:number;bottom:number};
export function resolveEmptyMedia(input:{scope:HomeMediaScope|null;eligible:boolean;current?:HomeMediaCandidate|null;retained?:HomeRetainedMedia|null}):EmptyMediaMode;
export function emptyMediaCenter(input:{mode:EmptyMediaMode;media:HomeMediaBox;visible:HomeMediaBox;radius:number;elapsedMs?:number;reducedMotion?:boolean;placementAllowed?:boolean;blocked?:HomeMediaBox[]}):{x:number;y:number}|null;

export type EmptyMediaFlightPoint={x:number;y:number};
export type EmptyMediaFlightLeg={from:EmptyMediaFlightPoint;target:EmptyMediaFlightPoint;ms:number;position:EmptyMediaFlightPoint};
export function advanceEmptyMediaFlight(previous:EmptyMediaFlightLeg|null,position:EmptyMediaFlightPoint,target:EmptyMediaFlightPoint|null,elapsedMs:number,reducedMotion?:boolean):EmptyMediaFlightLeg|null;

export function emptyMediaStageMatches(root:HTMLElement|null,pane:HTMLElement|null,scope:string|null|undefined,mode:"center"|"current"):boolean;
export function findEmptyMediaStagePane(root:HTMLElement|null,panes:HTMLElement[],scope:string|null|undefined,mode:"center"|"current"):HTMLElement|null;
export function publishEmptyMediaStageSignal(root:HTMLElement|null,pane:HTMLElement|null,mode:EmptyMediaMode,scopeKey?:object,decodedMedia?:{image:HTMLImageElement;src:string}):()=>void;
export function getEmptyMediaStageImage(root:HTMLElement|null,pane:HTMLElement|null,scope:string|null|undefined):HTMLImageElement|null;
export function singleHeroEmptyMode(input:{eligible:boolean;verifiedDecoded:boolean;existingVisual:boolean}):EmptyMediaMode;

export type HomePhotoAttempt<T>={line:T;frameKey:string;src:string};
export function homePhotoAttemptMatches<T>(active:HomePhotoAttempt<T>|null,captured:HomePhotoAttempt<T>|null,line:T,frameKey:string,src:string):boolean;

export function emptyMediaExitTarget(input:{position:EmptyMediaFlightPoint;media:HomeMediaBox;other?:HomeMediaBox;visible:HomeMediaBox;radius:number;blocked?:HomeMediaBox[]}):EmptyMediaFlightPoint|null;

export function revalidateRetainedHeroPhoto(candidate:string|null,verifiedSources:readonly string[]):string|null;

export function retainScopedHeroPhoto<T>(painted:{line:T;frameKey:string;src:string|null}|null,line:T,frameKey:string,verifiedSources:readonly string[]):string|null;

export function singleHeroPhotoUnavailable(input:{explicit:boolean;visual?:string;preparing:boolean;hasCandidate:boolean;hasRetained:boolean;failedCount:number}):boolean;

export type EmptyMediaExit={pane:HTMLElement;image:HTMLImageElement;scope:string;src:string;leg:EmptyMediaFlightLeg|null};
export function refreshEmptyMediaExit(root:HTMLElement|null,panes:HTMLElement[],exit:EmptyMediaExit|null):EmptyMediaExit|null;

export function selectEmptyMediaAwareDock(root:HTMLElement,foregroundOwnsOrb:boolean):Element|null;

export function emptyMediaGeometryKey(root:HTMLElement,upper:HTMLElement,lower:HTMLElement):string;

export function scopedPhotoCenterMask(root:HTMLElement,upper:HTMLElement,lower:HTMLElement,top:HomeMediaBox,bottom:HomeMediaBox,photo:boolean):HomeMediaBox|null;
