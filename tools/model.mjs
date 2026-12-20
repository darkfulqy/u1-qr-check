// Original test coupon geometry. Coordinates in millimetres in the bed frame.
import qr from "qrcode-generator";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export function label(text) {
  const code = qr(0, "M");
  code.addData(text, "Byte");
  code.make();
  const n = code.getModuleCount();
  return Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, column) => code.isDark(row, column)),
  );
}

function brick(triangles, x0, y0, z0, x1, y1, z1) {
  const v = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];
  const sides = [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ];
  for (const [a, b, c, d] of sides)
    triangles.push([v[a], v[b], v[c]], [v[a], v[c], v[d]]);
}

function binaryStl(triangles) {
  const out = Buffer.alloc(84 + 50 * triangles.length);
  out.write("Synthetic QR coupon. For offline inspection only.");
  out.writeUInt32LE(triangles.length, 80);
  let off = 84;
  for (const [a, b, c] of triangles) {
    const [x, y, z] = b.map((n, i) => n - a[i]);
    const [u, v, w] = c.map((n, i) => n - a[i]);
    const normal = [y * w - z * v, z * u - x * w, x * v - y * u];
    const len = Math.hypot(...normal);
    for (const n of [...normal.map((t) => t / len), ...a, ...b, ...c]) {
      out.writeFloatLE(n, off);
      off += 4;
    }
    off += 2;
  }
  return out;
}

export function project(
  dir,
  {
    text = "U1-BIN-042",
    pitch = 1.35,
    heads = 3,
    quiet = 4,
    lower = false,
    blank = false,
  } = {},
) {
  dir = resolve(dir);
  mkdirSync(dir, { recursive: true });
  const cells = label(text),
    n = cells.length,
    k = n + 2 * quiet,
    side = k * pitch;
  const parts = Array.from({ length: heads }, () => []);
  const [lo, hi] = lower ? [0, 0.4] : [0.6, 1];
  const left = 135 - side / 2,
    bottom = 135 - side / 2;
  brick(
    parts[0],
    left,
    bottom,
    lower ? 0.4 : 0,
    left + side,
    bottom + side,
    lower ? 1 : 0.6,
  );
  if (!blank)
    for (let y = 0; y < k; y++) {
      const row = Array.from({ length: k }, (_, i) => {
        const x = lower ? k - 1 - i : i;
        return cells[y - quiet]?.[x - quiet]
          ? 1 + ((x + y * 2) % (heads - 1))
          : 0;
      });
      for (let i = 0; i < k; ) {
        const h = row[i];
        let end = i + 1;
        while (end < k && row[end] === h) end++;
        if (h || lower) {
          const epsilon = 0.003;
          brick(
            parts[h],
            left + i * pitch + epsilon,
            bottom + (k - y - 1) * pitch + epsilon,
            lo,
            left + end * pitch - epsilon,
            bottom + (k - y) * pitch - epsilon,
            hi,
          );
        }
        i = end;
      }
    }
  const objects = [];
  parts.forEach((triangles, h) => {
    if (!triangles.length) return;
    const path = join(dir, "role" + h + ".stl");
    writeFileSync(path, binaryStl(triangles));
    objects.push({
      path,
      count: 1,
      filaments: [h + 1],
      assemble_index: [1],
      pos_x: [0],
      pos_y: [0],
      pos_z: [0],
    });
  });
  writeFileSync(
    join(dir, "assembly.json"),
    JSON.stringify(
      { plates: [{ plate_name: "Trace tag", need_arrange: false, objects }] },
      null,
      2,
    ),
  );
  writeFileSync(
    join(dir, "truth.json"),
    JSON.stringify(
      { text, pitch, n, side, lower, heads, quiet, blank },
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  project(process.argv[2], JSON.parse(process.argv[3] ?? "{}"));
}
