// The pixel at each point keeps the visible tool and the original line number.
// A stroke is a capsule with round ends. It represents a nominal footprint, not measured plastic.
const MAX_WORK = 95000000;

export function project(
  job,
  {
    size = 528,
    face = "top",
    factor = 1,
    region = job.bounds,
    layer = null,
  } = {},
) {
  if (
    !Number.isInteger(size) ||
    size < 64 ||
    size > 1280 ||
    !(factor >= 0.5 && factor <= 1.5)
  )
    throw new Error("range");
  if (!["top", "bottom"].includes(face)) throw new Error("face");
  if (layer != null && !job.areas.has(layer)) throw new Error("layer");
  const { xmin, ymin, xmax, ymax } = region;
  if (
    ![xmin, ymin, xmax, ymax].every(Number.isFinite) ||
    xmax <= xmin ||
    ymax <= ymin
  )
    throw new Error("region");
  const span = Math.max(xmax - xmin, ymax - ymin);
  if (span < 0.5) throw new Error("region");
  const mm = (size - 8) / span;
  const bottom = face === "bottom";
  const cx = (xmin + xmax) / 2,
    cy = (ymin + ymax) / 2;
  const ids = new Uint8Array(size * size);
  const lines = new Uint32Array(size * size);
  const fromX = (x) => size / 2 + (x - cx) * mm * (bottom ? -1 : 1);
  const fromY = (y) => size / 2 - (y - cy) * mm;
  const rx = Math.abs(((xmax - xmin) * mm) / 2);
  const ry = Math.abs(((ymax - ymin) * mm) / 2);
  const xLow = Math.ceil(size / 2 - rx - 0.5),
    xHigh = Math.floor(size / 2 + rx - 0.5);
  const yLow = Math.ceil(size / 2 - ry - 0.5),
    yHigh = Math.floor(size / 2 + ry - 0.5);
  let work = 0;
  function deposit(seg) {
    const x = fromX(seg.x0),
      y = fromY(seg.y0),
      endX = fromX(seg.x1),
      endY = fromY(seg.y1);
    const dx = endX - x,
      dy = endY - y,
      rr = (seg.w * mm * factor) / 2;
    if (Math.max(x, endX) + rr < xLow || Math.min(x, endX) - rr > xHigh + 1)
      return;
    const sq = dx * dx + dy * dy;
    const y0 = Math.max(yLow, Math.ceil(Math.min(y, endY) - rr - 0.5));
    const y1 = Math.min(yHigh, Math.floor(Math.max(y, endY) + rr - 0.5));
    for (let j = y0; j <= y1; j++) {
      // Limit each row to the span of the segment plus the circular caps.
      const my = j + 0.5 - y;
      const ta = dy ? (my - rr) / dy : 0,
        tb = dy ? (my + rr) / dy : 1;
      const a = x + dx * Math.max(0, Math.min(ta, tb));
      const b = x + dx * Math.min(1, Math.max(ta, tb));
      const i0 = Math.max(xLow, Math.ceil(Math.min(a, b) - rr - 0.5));
      const i1 = Math.min(xHigh, Math.floor(Math.max(a, b) + rr - 0.5));
      work += 1 + Math.max(0, i1 - i0 + 1);
      if (work > MAX_WORK) throw new Error("complex");
      for (let i = i0; i <= i1; i++) {
        const mx = i + 0.5 - x;
        const q = sq ? Math.max(0, Math.min(1, (dx * mx + dy * my) / sq)) : 0;
        const u = mx - q * dx,
          v = my - q * dy;
        if (u * u + v * v <= rr * rr) {
          ids[j * size + i] = seg.tool + 1;
          lines[j * size + i] = seg.line;
        }
      }
    }
  }
  // The first toolpath touching the bed is visible from below.
  // Reverse both layer and draw order for the underside, and mirror X.
  const levels = layer == null ? job.layers : [layer];
  for (let k = 0; k < levels.length; k++) {
    const group = job.areas.get(levels[bottom ? levels.length - 1 - k : k]);
    for (let n = 0; n < group.length; n++)
      deposit(group[bottom ? group.length - 1 - n : n]);
  }
  const counts = [0, 0, 0, 0];
  for (const id of ids) if (id) counts[id - 1]++;
  return { size, ids, lines, counts, mm, cx, cy, face, layer, factor, region };
}

export function atPixel(surface, i, j) {
  const { size, ids, lines, mm, cx, cy, face } = surface;
  if (i < 0 || j < 0 || i >= size || j >= size) return null;
  const offset = Math.floor(j) * size + Math.floor(i);
  return {
    x: cx + ((Math.floor(i) + 0.5 - size / 2) / mm) * (face === "top" ? 1 : -1),
    y: cy - (Math.floor(j) + 0.5 - size / 2) / mm,
    tool: ids[offset] - 1,
    line: lines[offset],
  };
}

export function rgb(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error("palette");
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export function pixels(surface, colors, empty = [198, 201, 199, 255]) {
  const lut = [empty, ...colors.map((c) => [...rgb(c), 255])];
  const rgba = new Uint8ClampedArray(surface.ids.length * 4);
  for (let i = 0, k = 0; i < surface.ids.length; i++) {
    const c = lut[surface.ids[i]];
    rgba[k++] = c[0];
    rgba[k++] = c[1];
    rgba[k++] = c[2];
    rgba[k++] = c[3];
  }
  return rgba;
}
