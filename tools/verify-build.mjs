import fs from "node:fs";
import assert from "node:assert/strict";
const file = fs.readFileSync("dist/index.html", "utf8");
assert.ok(
  !/__WORKER__|__PROGRAM__|__STYLES__|__SAMPLES__|__CREDITS__/.test(file),
);
assert.doesNotMatch(
  file,
  /<(?:script|img|link|iframe)\b[^>]*(?:src|href)\s*=/i,
);
assert.equal((file.match(/<\/script>/g) || []).length, 3);
assert.ok(file.includes("connect-src 'none'"));
const dialog = file.match(/<pre[^>]*id="credits"[^>]*>([\s\S]*?)<\/pre>/)[1];
assert.ok(dialog.includes("U1 QR Check 0.1.0 · Apache-2.0"));
assert.ok(dialog.includes("END OF TERMS AND CONDITIONS"));
for (const lib of ["jsqr", "fflate", "@zxing/library", "ts-custom-error"]) {
  const body = fs
    .readFileSync("node_modules/" + lib + "/LICENSE", "utf8")
    .trim();
  const escaped = body
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  assert.ok(dialog.includes(escaped), lib + " notice missing");
}
assert.doesNotMatch(file, /qrcode-generator|kazuhiko arase/i);
console.log("Verified offline HTML and component notices.");
