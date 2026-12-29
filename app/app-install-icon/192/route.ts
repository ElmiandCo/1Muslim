import { installIconResponse } from "../../lib/brand-install-icon";
export const runtime = "nodejs";
export const dynamic = "force-static";
export async function GET() {
  return installIconResponse(192);
}
