import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { inspect, verdict, contrastColors, reduce } from "../src/scan.mjs";
import { readerEvidence, groups } from "../src/presentation.mjs";
import { bundledJob } from "../src/inputs.mjs";
import { project } from "../src/raster.mjs";
import { cases } from "../src/text.mjs";
import { label } from "../tools/model.mjs";

const folder = new URL("../demo/", import.meta.url);
const reference = JSON.parse(
  fs.readFileSync(new URL("../report.json", import.meta.url), "utf8"),
);
const job = (name) =>
  bundledJob(fs.readFileSync(new URL(name + ".trace", folder), "utf8").trim());
const active = new Map();
function get(name) {
  if (!active.has(name)) {
    const c = cases.find((c) => c[0] === name);
    active.set(name, inspect(job(name), { face: c[4] }));
  }
  return active.get(name);
}
test("embedded traces reproduce the recorded plate masks and reader results", () => {
  for (const [name, , , text] of cases) {
    const s = get(name),
      baseline = reference.find((b) => b.name === name);
    assert.equal(
      createHash("sha256").update(s.surface.ids).digest("hex"),
      baseline.footprint,
      name,
    );
    assert.deepEqual(
      s.actual.readings.map((r) => +r.read),
      baseline.jsQR,
    );
    assert.deepEqual(
      s.actual.readings.map((r) => +r.zxing),
      baseline.zxing,
    );
    assert.equal(verdict(s, text), baseline.verdict);
    assert.equal(s.actual.hits, s.actual.readings.filter((x) => x.read).length);
    assert.equal(s.checks, 2 ** (s.tools.length - 1) - 1);
  }
});
test("same path mask can lose its mark when T0 and T2 share a colour", () => {
  const a = get("lost"),
    b = get("sample");
  assert.deepEqual(a.surface.ids, b.surface.ids);
  assert.notDeepEqual(a.colors, b.colors);
  assert.equal(a.nominal, null);
  assert.equal(a.actual.hits, 0);
  assert.equal(a.actual.independentHits, 0);
  assert.equal(verdict(a, "U1-BIN-042"), "contrast");
  assert.equal(a.options.length, 1);
  assert.equal(groups(a.options[0].mask), "T1 + T2");
  assert.equal(a.options[0].decoded.value, "U1-BIN-042");
  assert.equal(verdict(b, "U1-BIN-042"), "match");
});
test("alternate colours are simulated, never written back to the job", () => {
  const initial = job("lost"),
    before = structuredClone(initial.meta);
  const fixed = inspect(initial, { colors: contrastColors(6) });
  assert.equal(fixed.nominal.value, "U1-BIN-042");
  assert.deepEqual(initial.meta, before);
  assert.equal(verdict(get("lost"), "Other"), "differentGeometry");
});
test("comparison is exact, no trimming or silent case folding", () => {
  const result = get("duo160");
  assert.equal(verdict(result, "U1-BIN-042"), "match");
  assert.equal(verdict(result, "U1-BIN-042 "), "different");
  assert.equal(verdict(result, "u1-bin-042"), "different");
  assert.equal(verdict(result, ""), "read");
  assert.equal(result.actual.hits, 6);
  assert.equal(result.actual.independentHits, 6);
});
test("report contains no source name, path, expected string, or decoded string", () => {
  const result = get("duo160");
  const data = readerEvidence(
    { result, meta: job("duo160").meta, bounds: job("duo160").bounds },
    "private-target",
  );
  const serialized = JSON.stringify(data);
  assert.ok(!serialized.includes("U1-BIN-042"));
  assert.ok(!serialized.includes("private-target"));
  assert.ok(!serialized.includes("duo160"));
  assert.ok(data.targetSupplied);
  assert.equal(data.outcome, "different");
});
test("one positive reader is clearly separated from agreement", () => {
  const r = get("split4");
  assert.equal(r.checks, 7);
  assert.equal(r.both, false);
  assert.equal(r.actual.independentHits, 0);
  assert.equal(verdict(r, "AISLE-6/BIN-127"), "fragile");
  assert.equal(verdict({ ...r, ambiguous: true }, ""), "ambiguous");
});
test("empty crop differs from a blank plate or solid reverse face", () => {
  const c = job("reverse");
  assert.equal(verdict(get("reverse"), "U1-BIN-042"), "match");
  assert.equal(verdict(inspect(c, { face: "top" })), "one");
  assert.equal(
    verdict(
      inspect(c, { region: { xmin: 80, xmax: 100, ymin: 80, ymax: 100 } }),
    ),
    "empty",
  );
  assert.equal(verdict(get("blank")), "one");
  assert.equal(get("blank").checks, 0);
});
test("a small printed region is not magically reconstructed from the known text", () => {
  const r = get("tiny");
  assert.equal(verdict(r, "U1-BIN-042"), "unknown");
  assert.equal(r.options.length, 0);
  assert.equal(r.nominal, null);
});
test("known module centres in the two-colour projection agree with the independent model", () => {
  const s = get("duo160").surface;
  const cells = label("U1-BIN-042");
  let tested = 0;
  for (let row = 0; row < cells.length; row++)
    for (let col = 0; col < cells.length; col++) {
      const x = Math.floor(s.size / 2 + (col - 10) * 1.6 * s.mm);
      const y = Math.floor(s.size / 2 + (row - 10) * 1.6 * s.mm);
      assert.equal(
        s.ids[s.size * y + x],
        cells[row][col] ? 2 : 1,
        "module " + [row, col],
      );
      tested++;
    }
  assert.equal(tested, 441);
});
test("reversed colours and T0 as the dark role are supported", () => {
  const r = get("inverted");
  assert.equal(r.nominal.value, "SPARE-108");
  assert.equal(r.both, true);
  assert.equal(r.options[0].mask, 1);
});
test("each visible pixel points to a path from the same tool", () => {
  for (const [name, , , , face] of cases) {
    const j = job(name);
    const tools = new Map(j.rows.map((x) => [x.line, x.tool + 1]));
    const s = project(j, { face });
    for (let i = 0; i < s.ids.length; i++) {
      if (s.ids[i] === 0) assert.equal(s.lines[i], 0);
      else {
        assert.ok(s.lines[i] > 0);
        assert.equal(s.ids[i], tools.get(s.lines[i]));
      }
    }
  }
});
test("sampled pixels are actual area averages", () => {
  const a = new Uint8ClampedArray([
    8, 16, 8, 255, 24, 12, 20, 255, 0, 8, 12, 255, 8, 16, 4, 255,
  ]);
  assert.deepEqual([...reduce(a, 2, 2)], [10, 13, 11, 255]);
  assert.throws(() => reduce(a, 2, 3), /scale/);
});

test("changing only T2 to dark teal recovers the lost label in both readers", () => {
  const j = job("lost");
  const colors = j.meta.swatches.slice();
  colors[2] = "#0C6775";
  const r = inspect(j, { colors });
  assert.equal(r.both, true);
  assert.equal(r.actual.hits, 2);
  assert.equal(r.actual.independentHits, 1);
  assert.deepEqual(r.actual.confirmations, ["U1-BIN-042"]);
  assert.equal(r.nominal.value, "U1-BIN-042");
  assert.equal(verdict(r, "U1-BIN-042"), "match");
});

test("a single positive 88 px decode is explicitly flagged", () => {
  const r = get("split4");
  assert.deepEqual(
    r.actual.readings.filter((x) => x.read).map((x) => x.side),
    [88],
  );
  assert.ok(r.actual.readings.every((q) => !q.zxing));
  assert.equal(r.actual.hits, 1);
});

test("plate number, layer, colour provenance and crop survive report export without plate labels", () => {
  const j = job("duo160"),
    region = { xmin: 126, ymin: 126, xmax: 142, ymax: 142 };
  const result = inspect(j, { region, layer: 0.25 });
  const data = {
    result,
    meta: j.meta,
    bounds: j.bounds,
    selected: 2,
    choices: ["first", "second", "private-plate"],
  };
  const out = readerEvidence(data, "test-only-text", true);
  assert.equal(out.plateOrdinal, 3);
  assert.equal(out.paletteSource, "simulation");
  assert.equal(out.sliceZ, 0.25);
  assert.deepEqual(out.crop, region);
  assert.deepEqual(out.visiblePixels, result.surface.counts);
  assert.deepEqual(out.palette, result.colors);
  assert.equal(out.perSide.length, 6);
  assert.doesNotMatch(
    JSON.stringify(out),
    /private-plate|test-only-text|U1-BIN/,
  );
});

test("the 33 recorded samples distinguish no reads from exact text matches", () => {
  const extra = JSON.parse(
    fs.readFileSync(new URL("../follow-up.json", import.meta.url), "utf8"),
  );
  const records = [...reference, ...extra];
  assert.equal(records.length, 33);
  assert.equal(new Set(records.map((x) => x.name)).size, 33);
  assert.equal(records.filter((x) => x.blank).length, 2);
  assert.ok(
    records.filter((x) => x.blank).every((x) => x.allDecodedMatch === null),
  );
  assert.equal(records.filter((x) => x.allDecodedMatch === null).length, 6);
  for (const r of records) {
    assert.equal(r.measuredFrom, "gcode");
    assert.equal(
      r.allDecodedMatch,
      r.jsQR.some(Boolean) || r.zxing.some(Boolean) ? true : null,
    );
  }
});
