export type HomeDrawerMotion = { open: boolean; side: "left" | "right"; hasOpened: boolean };
export function syncHomeDrawerMotion(previous: HomeDrawerMotion, open: boolean): HomeDrawerMotion;
