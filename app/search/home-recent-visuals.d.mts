export type RecentSavedTopicPhoto={
 imageUrl:string;thumbnailUrl:string;pageUrl:string;title:string;source:string;
};
export type RecentSavedTopicVisual={
 id:string;title:string;photos:RecentSavedTopicPhoto[];
};
export declare function selectSavedTopicVisual(
 payload:unknown,ownerId:string,id:string,title:string
):RecentSavedTopicVisual|null;
export declare function uniqueSavedTopics(
 topics:ReadonlyArray<RecentSavedTopicVisual|null|undefined>,max?:number
):RecentSavedTopicVisual[];
