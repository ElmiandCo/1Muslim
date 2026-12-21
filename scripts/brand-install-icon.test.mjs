import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";

test("approved white install artwork yields compatible square PNG icons", async () => {
  const source = await readFile(new URL("../public/icons/1m-install-v2.webp", import.meta.url));
  const metadata = await sharp(source).metadata();
  assert.equal(metadata.width, 512);
  assert.equal(metadata.height, 512);
  for (const size of [180, 192, 512]) {
    const image = await sharp(source).resize(size, size).png().toBuffer();
    const result = await sharp(image).metadata();
    assert.equal(result.format, "png");
    assert.equal(result.width, size);
    assert.equal(result.height, size);
  }
  const manifest = await readFile(new URL("../app/manifest.ts", import.meta.url), "utf8");
  assert.match(manifest, /\/app-install-icon\/192\?v=20261221/);
  assert.match(manifest, /\/app-install-icon\?v=20261221/);
  assert.match(manifest, /\/apple-icon\?v=20261221/);
});
