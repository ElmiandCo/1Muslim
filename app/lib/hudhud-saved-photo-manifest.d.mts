/** Source-backed saved presentation metadata, not binary assets. */
export type SavedHudHudPhoto = {
 imageUrl:string;thumbnailUrl:string;pageUrl:string;title:string;source:string;
 width?:number;height?:number;
};
export declare function sanitizeSavedPhotoManifest(value:unknown):SavedHudHudPhoto[];
