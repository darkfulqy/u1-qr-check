import fs from "node:fs";
import { strToU8, zlibSync } from "fflate";
import { parseGcode } from "../src/gcode.mjs";
import { bundledJob } from "../src/inputs.mjs";
import assert from "node:assert/strict";

const [src, dest] = process.argv.slice(2);
if (!src || !dest)
  throw new Error("Pass a raw plate .gcode and a destination .trace");
const job = parseGcode(fs.readFileSync(src, "utf8"));
const { meta, bounds } = job;
const paths = job.rows.map((s) => [
  s.x0,
  s.y0,
  s.x1,
  s.y1,
  s.z,
  s.w,
  s.tool,
  s.line,
  s.object,
]);
const compressed = Buffer.from(
  zlibSync(strToU8(JSON.stringify({ meta, bounds, paths })), { level: 9 }),
).toString("base64");
assert.deepEqual(bundledJob(compressed), job);
fs.writeFileSync(dest, compressed + "\n", { flag: "wx" });
console.log(
  dest,
  meta.paths,
  "paths,",
  meta.layerCount,
  "layers,",
  compressed.length,
  "bytes",
);
