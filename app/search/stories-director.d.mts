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
