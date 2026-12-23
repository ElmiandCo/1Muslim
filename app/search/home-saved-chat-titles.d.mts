export type SavedChatTitle={id:string;title:string};
export type SavedChatView={status:"loading"|"off"|"ready"|"unavailable";rows:SavedChatTitle[]};
export declare function decodeSavedChatTitles(value:unknown,ownerId:string):SavedChatView;
