export type DirectorCommand=
 | {kind:"stop"|"save"|"write"|"portrait"}
 | {kind:"panel";panel:"script"|"cast"|"location"|"wardrobe"|"props"|"settings"}
 | {kind:"newCharacter";description:string}
 | {kind:"character";action:"show"|"select"|"edit"|"cast";name:string}
 | {kind:"project";mode:"video"|"image"|"message";story:string}
 | {kind:"setting";field:"duration"|"style"|"pacing"|"quality"|"aspect";value:string}
 | {kind:"direction";field:"location"|"wardrobe"|"props";value:string}
 | {kind:"scene";description:string}
 | {kind:"editScene";index:number;description:string}
 | {kind:"moveScene";index:number;delta:-1|1};
export function parseStoriesDirectorCommand(raw:unknown):DirectorCommand|null;
export function matchStoriesCharacter<T extends {name:string}>(characters:T[],name:string):{kind:"found";character:T}|{kind:"ambiguous"|"missing"};

export type SceneDirection={camera?:string;lighting?:string};
type EditableScene={id:string;description:string;frames?:number;direction?:SceneDirection;support?:{camera:string}};
type EditableProject={mode:string;duration:string;branded:boolean;scenes:EditableScene[]};
export type SceneEditProposal={kind:"scene-edit";sceneId:string;field:string;before:string;after:string;providerDispatch:false};
export type SceneEditApplied<P extends EditableProject>={project:P;sceneId:string;providerDispatch:false};
export function readSceneDirection(value:unknown):SceneDirection|undefined;
export function proposeStoriesSceneEdit<P extends EditableProject>(project:P,sceneId:string,raw:string):SceneEditProposal|{kind:"unavailable";message:string};
export function applyStoriesSceneEdit<P extends EditableProject>(project:P,proposal:SceneEditProposal,approved:boolean):SceneEditApplied<P>|null;
export function discardStoriesSceneEdit(proposal:SceneEditProposal):void;
export function undoStoriesSceneEdit<P extends EditableProject>(project:P,applied:SceneEditApplied<P>):P|null;

export function parseSceneReviewCommand(raw:unknown):"accept"|"reject"|"undo"|null;
export function isSceneReviewCommandPrefix(raw:unknown):boolean;
