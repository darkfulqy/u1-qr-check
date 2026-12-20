import { build } from "esbuild";
import fs from "node:fs";
import { join } from "node:path";
import { cases } from "../src/text.mjs";
const read = (file) => fs.readFileSync(file, "utf8");
const html = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
async function bundle(entry) {
  const { outputFiles } = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    legalComments: "inline",
    platform: "browser",
    format: "iife",
    target: "es2020",
    write: false,
    charset: "utf8",
  });
  return outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
}
const worker = await bundle("src/worker.mjs");
const app = await bundle("src/app.mjs");
const data = Object.fromEntries(
  cases.map(([id]) => [id, read(join("demo", id + ".trace")).trim()]),
);
const credits = [
  "U1 QR Check 0.1.0 · Apache-2.0\n" + read("LICENSE"),
  "jsQR 1.4.0 · Cosmo Wolfe and contributors · https://github.com/cozmo/jsQR · Apache-2.0\n" +
    read("node_modules/jsqr/LICENSE"),
  "fflate 0.8.4 · https://github.com/101arrowz/fflate\n" +
    read("node_modules/fflate/LICENSE"),
  "@zxing/library 0.21.3 · ZXing authors and contributors · https://github.com/zxing-js/library\n" +
    read("node_modules/@zxing/library/LICENSE"),
  "ts-custom-error 3.3.1 · https://github.com/adriengibrat/ts-custom-error\n" +
    read("node_modules/ts-custom-error/LICENSE"),
].join("\n\n");
const output = read("src/view.html")
  .replace("/*__STYLES__*/", () => read("src/style.css"))
  .replace("__CREDITS__", () => html(credits))
  .replace("__WORKER__", () => worker)
  .replace("__SAMPLES__", () => JSON.stringify(data))
  .replace("/*__PROGRAM__*/", () => app);
fs.mkdirSync("dist", { recursive: true });
fs.writeFileSync("dist/index.html", output);
console.log(
  "Standalone HTML",
  Buffer.byteLength(output),
  "bytes;",
  Object.keys(data).length,
  "bundled cases",
);
