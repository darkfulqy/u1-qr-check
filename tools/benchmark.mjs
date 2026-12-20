import fs from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { parseGcode } from "../src/gcode.mjs";
import { bundledJob } from "../src/inputs.mjs";
import { inspect, verdict } from "../src/scan.mjs";

const [root = "demo", mode = "trace", destination] = process.argv.slice(2);
const rows = [];
const cases =
  mode === "source"
    ? fs
        .readdirSync(root)
        .filter((n) => fs.existsSync(join(root, n, "sliced/plate_1.gcode")))
        .sort()
    : fs
        .readdirSync(root)
        .filter((n) => n.endsWith(".trace"))
        .map((n) => n.slice(0, -6))
        .sort();
for (const name of cases) {
  const raw =
    mode === "source"
      ? fs.readFileSync(join(root, name, "sliced/plate_1.gcode"))
      : null;
  const job = raw
    ? parseGcode(raw.toString("utf8"))
    : bundledJob(fs.readFileSync(join(root, name + ".trace"), "utf8").trim());
  const truth = raw
    ? JSON.parse(fs.readFileSync(join(root, name, "truth.json"), "utf8"))
    : JSON.parse(fs.readFileSync("report.json")).find((v) => v.name === name);
  const options = { face: truth.lower ? "bottom" : "top" };
  const r = inspect(job, options);
  const expected = truth.text;
  const other = r.actual.confirmations;
  const outputs = [
    ...r.actual.values.map((v) => v.value),
    ...other.filter(Boolean),
  ];
  const processConfig = join(root, name, "process.json");
  const wall = fs.existsSync(processConfig)
    ? JSON.parse(fs.readFileSync(processConfig, "utf8")).wall_generator
    : truth.wall;
  const item = {
    name,
    measuredFrom: raw ? "gcode" : "trace",
    text: truth.text,
    pitch: truth.pitch,
    lower: truth.lower,
    heads: truth.heads,
    blank: truth.blank,
    wall: wall || "classic",
    size: job.rows.length,
    verdict: verdict(r, expected),
    jsQR: r.actual.readings.map((v) => (v.read ? 1 : 0)),
    zxing: r.actual.readings.map((t) => (t.zxing ? 1 : 0)),
    allDecodedMatch: outputs.length
      ? outputs.every((t) => t === expected)
      : null,
    splits: r.checks,
    recovered: r.options.map((o) => o.mask),
    widths: r.trials.map((v) => v.hits),
    footprint: createHash("sha256").update(r.surface.ids).digest("hex"),
  };
  if (raw) item.rawSha256 = createHash("sha256").update(raw).digest("hex");
  rows.push(item);
  console.log(
    name,
    item.verdict,
    item.jsQR.join(""),
    item.zxing.join(""),
    item.allDecodedMatch,
  );
}
if (destination)
  fs.writeFileSync(destination, JSON.stringify(rows, null, 2) + "\n", {
    flag: "wx",
  });
if (!rows.length || !rows.every((r) => r.allDecodedMatch !== false))
  process.exitCode = 1;
