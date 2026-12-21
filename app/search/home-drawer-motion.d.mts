export type HomeDrawerMotion = { open: boolean; side: "left" | "right"; hasOpened: boolean };
export function syncHomeDrawerMotion(previous: HomeDrawerMotion, open: boolean): HomeDrawerMotion;

export function drawerPrivateScope(open: boolean, guest: boolean, ownerId: string|null): string|null;
