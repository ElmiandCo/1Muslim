import { installIconResponse } from "./lib/brand-install-icon";

export const runtime = "nodejs";
export const dynamic = "force-static";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return installIconResponse(180);
}
