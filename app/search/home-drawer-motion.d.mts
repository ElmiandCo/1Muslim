export type HomeDrawerMotion = { open: boolean; side: "left" | "right"; hasOpened: boolean };
export function syncHomeDrawerMotion(previous: HomeDrawerMotion, open: boolean): HomeDrawerMotion;

export function drawerPrivateScope(open: boolean, guest: boolean, ownerId: string|null): string|null;

export type DrawerFocusPosition = "opener"|"first"|"last"|"other";
export function drawerBoundaryFocus(position: DrawerFocusPosition, reverse: boolean): "opener"|"first"|"last"|null;

export function drawerSwipeDirection(dx:number,dy:number,elapsedMs:number):"left"|"right"|null;

export function drawerDragOffset(dx:number,dy:number,width:number):number;
export function drawerShouldClose(dx:number,dy:number,elapsedMs:number,width:number):boolean;
