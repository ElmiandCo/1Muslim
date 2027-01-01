/** Types for the display-only caption and link utilities. */
export declare function hudHudMiddleLiveCaption(raw:string,activeChar?:number):string;
export type HudHudMiddleSourceLink={title:string;url:string};
export declare function hudHudUniquePresentationLinks(
 links:ReadonlyArray<HudHudMiddleSourceLink>,
 limit?:number
):HudHudMiddleSourceLink[];
