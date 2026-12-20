import jsQR from "jsqr";
import { readZXing } from "./reader.mjs";
import { project, pixels, rgb } from "./raster.mjs";

export const defaultColors = ["#F2EEE6", "#152735", "#228980", "#CD653F"];
export const divisions = [1, 2, 3, 4, 6, 8];

// Integrate square cells of the same raster. Do not round a toolpath onto the QR grid,
// edit modules, re-encode the expected text or infer data from the source filename.
export function reduce(data, size, d) {
  if (
    !Number.isInteger(d) ||
    d <= 0 ||
    size % d ||
    data.length !== size * size * 4
  )
    throw new Error("scale");
  if (d === 1) return data;
  const result = new Uint8ClampedArray(data.length / (d * d));
  for (let y = 0, k = 0; y < size; y += d)
    for (let x = 0; x < size; x += d) {
      let a = 0,
        b = 0,
        c = 0;
      for (let v = y; v < y + d; v++)
        for (let u = x; u < x + d; u++) {
          const i = (v * size + u) * 4;
          a += data[i];
          b += data[i + 1];
          c += data[i + 2];
        }
      result[k++] = a / (d * d);
      result[k++] = b / (d * d);
      result[k++] = c / (d * d);
      result[k++] = 255;
    }
  return result;
}

function unpack(q, divisor) {
  if (!q || q.binaryData.length === 0) return null;
  const points = [
    "topLeftCorner",
    "topRightCorner",
    "bottomRightCorner",
    "bottomLeftCorner",
  ].map((key) => [q.location[key].x * divisor, q.location[key].y * divisor]);
  if (!points.flat().every(Number.isFinite)) return null;
  const value = q.data && !q.data.includes("\ufffd") ? q.data : null;
  return { value, bytes: q.binaryData, version: q.version, points };
}

export function same(a, b) {
  return (
    !!a &&
    !!b &&
    a.bytes.length === b.bytes.length &&
    a.bytes.every((v, i) => v === b.bytes[i])
  );
}

export function sample(surface, colors, second = false) {
  const confirmations = [];
  const { size } = surface;
  const data = pixels(surface, colors);
  const values = [];
  const readings = divisions.map((d) => {
    const side = size / d;
    const scaled = reduce(data, size, d);
    const extra = second ? readZXing(scaled, side) : null;
    if (extra && !confirmations.includes(extra)) confirmations.push(extra);
    const q = unpack(
      jsQR(scaled, side, side, { inversionAttempts: "attemptBoth" }),
      d,
    );
    if (q && !values.some((v) => same(v, q))) values.push(q);
    return {
      side,
      read: !!q,
      zxing: !!extra,
      group: q ? values.findIndex((v) => same(v, q)) : -1,
    };
  });
  return {
    first: values[0] || null,
    values,
    readings,
    confirmations,
    independentHits: readings.filter((r) => r.zxing).length,
    hits: readings.filter((r) => r.read).length,
  };
}
const luma = (hex) => {
  const [r, g, b] = rgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
export function contrastColors(mask) {
  return Array.from({ length: 4 }, (_, i) =>
    mask & (1 << i) ? "#112027" : "#FAFAF7",
  );
}

// Opposite polarities represent the same head grouping. Classify only tools
// visible in the current crop. Select the polarity closest to the chosen spools.
export function separations(surface, colors) {
  const tools = surface.counts
    .map((n, t) => (n ? t : -1))
    .filter((t) => t >= 0);
  const active = tools.reduce((sum, t) => sum | (1 << t), 0);
  const results = [];
  let checks = 0;
  if (tools.length < 2) return { checks, results };
  const lightness = colors.map(luma);
  const cost = (m) =>
    tools.reduce(
      (s, t) => s + (m & (1 << t) ? lightness[t] : 1 - lightness[t]),
      0,
    );
  for (let k = 1; k < 1 << (tools.length - 1); k++) {
    let mask = 0;
    for (let i = 1; i < tools.length; i++)
      if (k & (1 << (i - 1))) mask |= 1 << tools[i];
    if (cost(active ^ mask) < cost(mask)) mask = active ^ mask;
    const samples = sample(surface, contrastColors(mask));
    checks++;
    if (samples.first)
      results.push({
        mask,
        light: active ^ mask,
        penalty: cost(mask),
        decoded: samples.first,
        samples,
      });
  }
  results.sort(
    (a, b) =>
      b.samples.hits - a.samples.hits ||
      a.penalty - b.penalty ||
      a.mask - b.mask,
  );
  return { checks, results };
}

export { verdict } from "./presentation.mjs";

export function inspect(job, opts = {}) {
  const colors = defaultColors.map(
    (c, i) => opts.colors?.[i] || job.meta.swatches[i] || c,
  );
  const surface = project(job, { ...opts, size: 528, factor: 1 });
  const tools = surface.counts
    .map((v, i) => (v ? i : -1))
    .filter((t) => t >= 0);
  const actual = sample(surface, colors, true);
  const zx = actual.confirmations[0] ?? null;
  const primary = actual.first;
  const nominal =
    primary ||
    (zx != null
      ? { value: zx, bytes: null, version: null, points: null }
      : null);
  const both = !!primary && primary.value != null && zx === primary.value;
  const { checks, results: options } = separations(surface, colors);
  const ref = actual.first || options[0]?.decoded || null;
  let ambiguous =
    actual.values.length > 1 ||
    actual.confirmations.length > 1 ||
    (zx != null && !!ref && ref.value !== zx) ||
    options.some((t) => t.samples.values.some((v) => !same(v, ref)));
  const trials = [0.9, 1, 1.1].map((factor) => {
    const samples =
      factor === 1
        ? actual
        : sample(project(job, { ...opts, size: 528, factor }), colors);
    if (
      samples.values.length > 1 ||
      (ref && samples.first && !same(samples.first, ref))
    )
      ambiguous = true;
    return {
      factor,
      read: !!samples.first,
      hits: samples.hits,
      consistent: same(samples.first, ref),
    };
  });
  return {
    surface,
    colors,
    tools,
    nominal,
    both,
    actual,
    checks,
    options,
    ambiguous,
    trials,
  };
}
