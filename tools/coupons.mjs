// Test-only geometry and reproducibility metadata. Does not run a slicer or connect to any hardware.
import fs from "node:fs";
import path from "node:path";
import { project } from "./model.mjs";

const [profiles, dest, which = "lost"] = process.argv.slice(2);
if (!profiles || !dest)
  throw new Error(
    "Usage: node tools/coupons.mjs PROFILE_ROOT NEW_OUTPUT_DIRECTORY [case|all]",
  );
const root = path.resolve(profiles);
const cases = JSON.parse(
  fs.readFileSync(new URL("cases.json", import.meta.url), "utf8"),
);
const chosen = cases.filter((c) => which === "all" || which === c.name);
if (!chosen.length) throw new Error("Unknown case. See tools/cases.json.");
function profile(kind, name, chain = new Set()) {
  if (
    chain.has(name) ||
    chain.size > 16 ||
    [/\//, /\\/, /^\.\.?$/].some((re) => re.test(name))
  )
    throw new Error("Invalid profile inheritance");
  chain.add(name);
  const filename = path.join(root, kind, name + ".json");
  const entry = JSON.parse(
    fs.readFileSync(filename, "utf8").replace(/^\uFEFF/, ""),
  );
  const base = entry.inherits ? profile(kind, entry.inherits, chain) : {};
  delete entry.inherits;
  return { ...base, ...entry, from: "system", instantiation: "true" };
}
const machine = profile("machine", "Snapmaker U1 (0.4 nozzle)");
const normal = profile("process", "0.20mm Standard @Snapmaker U1 (0.4 nozzle)");
const pla = profile("filament", "Generic PLA @U1 0.4 nozzle");
fs.mkdirSync(dest); // do not overwrite an existing experiment
for (const c of chosen) {
  const folder = path.resolve(dest, c.name);
  project(folder, c);
  const save = (name, data) => {
    const filename = path.join(folder, name + ".json");
    fs.writeFileSync(filename, JSON.stringify(data, null, 2) + "\n", {
      flag: "wx",
    });
    return filename;
  };
  const filaments = c.colors.map((col, i) =>
    save("filament" + i, {
      ...pla,
      name: "Generic PLA proof " + (i + 1),
      filament_colour: [col],
      default_filament_colour: [col],
    }),
  );
  const processProfile = { ...normal, post_process: [] };
  if (c.wall === "arachne") processProfile.wall_generator = "arachne";
  const out = path.join(folder, "sliced");
  fs.mkdirSync(out);
  save("args", [
    "--debug",
    "2",
    "--datadir",
    path.resolve(dest, "scratch"),
    "--load-settings",
    [save("machine", machine), save("process", processProfile)].join(";"),
    "--load-filaments",
    filaments.join(";"),
    "--load-assemble-list",
    path.join(folder, "assembly.json"),
    "--curr-bed-type",
    "High Temp Plate",
    "--slice",
    "0",
    "--outputdir",
    out,
  ]);
}
console.log(
  chosen.length +
    " test project(s) prepared. No machine control or printer connection.",
);
