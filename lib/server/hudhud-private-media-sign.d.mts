export type PrivateMediaRow={id:string;owner_id:string;media_type:string;object_path:string;deleted_at:string|null};
export function issuePrivateMediaLink(input:{accessToken:string;itemId:string},deps:{
 verifyUser:(accessToken:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 findActiveItem:(ownerId:string,itemId:string)=>Promise<PrivateMediaRow|null>;
 signObject:(bucket:string,path:string,expiresIn:number)=>Promise<string|null>;
}):Promise<{signedUrl:string;expiresIn:number}|null>;

export type PrivateMediaListRow=PrivateMediaRow&{byte_count:number;created_at:string;display_name?:string|null};
export type PrivateMediaListItem={id:string;mediaType:string;bytes:number;createdAt:string;displayName?:string};
export function listPrivateMedia(input:{accessToken:string},deps:{
 verifyUser:(accessToken:string)=>Promise<{id:string;is_anonymous?:boolean}|null>;
 listActiveItems:(ownerId:string,limit:number)=>Promise<PrivateMediaListRow[]>;
}):Promise<{kind:"unauthorized"}|{kind:"list";items:PrivateMediaListItem[];hasMore:boolean}>;
