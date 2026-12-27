export declare function favoriteStorageKey(owner:string):string|null;
export declare function readSavedFavorites(owner:string,store?:Pick<Storage,"getItem">):string[];
export declare function writeSavedFavorites(owner:string,ids:string[],store?:Pick<Storage,"setItem">):boolean;
