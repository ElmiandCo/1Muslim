import {GUEST_MAINTENANCE} from "../../../lib/guest-maintenance";
import { NextResponse } from "next/server";
import { createClient } from "../../../../utils/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie", "Referrer-Policy": "no-referrer" };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function GET(request: Request) {
  try {
    if(GUEST_MAINTENANCE)return reply({error:"Private cloud unavailable"},503);
    const owner=request.headers.get("x-drive-owner");
    const query = new URL(request.url).searchParams;
    const folder = query.get("folder");
    const rawOffset = query.get("offset") ?? "0";
    if ((folder !== null && !uuid.test(folder)) || !/^(0|[1-9][0-9]{0,6})$/.test(rawOffset) || Number(rawOffset) > 1000000) {
      return reply({ error: "Invalid folder or page" }, 400);
    }
    const client = await createClient();
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user || user.is_anonymous || user.id!==owner) return reply({ error: "Sign in required" }, 401);
    const { data, error } = await client.rpc("one_muslim_drive_snapshot", { p_folder: folder, p_offset: Number(rawOffset) });
    if (error) return reply({ error: "Drive unavailable" }, 503);
    if (!data) return reply({ error: "Folder not found" }, 404);
    return reply({ snapshot: data });
  } catch {
    return reply({ error: "Drive unavailable" }, 503);
  }
}
