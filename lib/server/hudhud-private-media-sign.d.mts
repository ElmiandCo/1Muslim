export type PrivateMediaRow={id:string;owner_id:string;media_type:string;object_path:string;deleted_at:string|null};
export function issuePrivateMediaLink(input:{accessToken:string;itemId:string},deps:{
 verifyUser:(accessToken:string)=>Promise<{id:string}|null>;
 findActiveItem:(ownerId:string,itemId:string)=>Promise<PrivateMediaRow|null>;
 signObject:(bucket:string,path:string,expiresIn:number)=>Promise<string|null>;
}):Promise<{signedUrl:string;expiresIn:number}|null>;
