import sharp from "sharp";
import { join } from "node:path";

// The exact owner-selected white 1M. artwork, resized from the approved image.
// PNG delivery is generated at build time for browser/OS install compatibility.
export async function installIconResponse(size: 180 | 192 | 512): Promise<Response> {
  const source = join(process.cwd(), "public", "icons", "1m-install-v2.webp");
  const png = await sharp(source).resize(size, size).png().toBuffer();
  return new Response(new Uint8Array(png), {
    headers: {"Content-Type": "image/png", "Cache-Control": "public, max-age=86400"},
  });
}
