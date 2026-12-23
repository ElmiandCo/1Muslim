export type SavedKind="liked"|"toBuy";
export type SavedReference={productUrl:string;title:string;merchant:string;imageUrl:string|null;checkedAt:string};
export type SavedEntry=SavedReference&{liked:boolean;toBuy:boolean};
export const MAX_SAVED:number;
export function parseSavedList(raw:string|null):SavedEntry[];
export function changeSavedList(rows:SavedEntry[],product:SavedReference,kind:SavedKind,enabled:boolean):SavedEntry[]|null;
export function savedImage(row:SavedReference,now?:number):string|null;
export function matchingSaved(rows:SavedEntry[],kind:SavedKind,query:string):SavedEntry[];
