// Parse nominal XY deposition. The input is text only; machine macros are never evaluated.
const OBJECT =
  /^(?:(?:inner|outer|overhang) wall|(?:external )?perimeter|overhang perimeter|(?:top|bottom) (?:surface|solid infill)|(?:internal |sparse |solid |internal solid |gap |bridge |external bridge |internal bridge |top )?(?:infill|fill|bridge)|gap fill|bridge|internal bridge|ironing|skin|small perimeter|thin wall|solid layer|wall-(?:inner|outer))$/i;
const EXCLUDED =
  /(?:prime|purge|wipe|tower|support|skirt|brim|raft|custom|travel|flush|ooze|calibration|overhang support)/i;
const NUMBER = /([a-z])\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/gi;
const MAX_SEGMENTS = 700000;
const MAX_LINES = 1800000;
const EPS = 1e-6;

function words(rest) {
  const parsed = Object.create(null);
  for (const match of rest.matchAll(NUMBER)) {
    const value = Number(match[2]);
    if (!Number.isFinite(value) || Math.abs(value) > 1e8)
      throw new Error("range");
    parsed[match[1].toUpperCase()] = value;
  }
  return parsed;
}

function palette(field) {
  return field
    .split(/[;,]/)
    .slice(0, 4)
    .map((raw) => {
      const color = raw.trim().replaceAll('"', "");
      return /^#[0-9a-f]{6}(?:ff)?$/i.test(color)
        ? color.slice(0, 7).toUpperCase()
        : null;
    });
}

function arc(x0, y0, x1, y1, w, clockwise, draw) {
  // Standard XY arcs. I/J are offsets from the start. A signed R selects a short or long sweep.
  let cx, cy;
  if ("I" in w || "J" in w) {
    cx = x0 + (w.I || 0);
    cy = y0 + (w.J || 0);
  } else if ("R" in w) {
    const dx = x1 - x0,
      dy = y1 - y0,
      d = Math.hypot(dx, dy);
    if (!d || Math.abs(w.R) * 2 < d - EPS) throw new Error("arc");
    const side = (clockwise ? -1 : 1) * Math.sign(w.R);
    const h = Math.sqrt(Math.max(0, w.R * w.R - (d * d) / 4));
    cx = (x0 + x1) / 2 - (side * dy * h) / d;
    cy = (y0 + y1) / 2 + (side * dx * h) / d;
  } else throw new Error("arc");
  const r = Math.hypot(x0 - cx, y0 - cy);
  if (!r || r > 20000 || Math.abs(Math.hypot(x1 - cx, y1 - cy) - r) > 0.05)
    throw new Error("arc");
  const start = Math.atan2(y0 - cy, x0 - cx);
  let sweep = Math.atan2(y1 - cy, x1 - cx) - start;
  if (clockwise && sweep >= 0) sweep -= 2 * Math.PI;
  if (!clockwise && sweep <= 0) sweep += 2 * Math.PI;
  if (w.P && w.P !== 1) throw new Error("arc");
  const count = Math.ceil(
    Math.abs(sweep) / Math.min(0.25, Math.sqrt(0.08 / r)),
  );
  for (let i = 1; i < count; i++) {
    const a = start + (sweep * i) / count;
    draw(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  draw(x1, y1);
}

export function parseGcode(text) {
  if (typeof text !== "string" || text.includes("\0"))
    throw new Error("format");
  const warnings = new Set();
  const lengths = [0, 0, 0, 0];
  const rows = [];
  const areas = new Map();
  const deposits = [0, 0, 0, 0];
  let xmin = Infinity,
    ymin = Infinity,
    xmax = -Infinity,
    ymax = -Infinity;
  let mode = "mm",
    relative = false,
    relativeE = false,
    plane = 17,
    absoluteIJ = false;
  let x = 0,
    y = 0,
    z = 0,
    e = 0,
    tool = 0,
    role = "",
    width = 0,
    nominal = 0.42;
  let machine = "",
    generator = "",
    colors = [],
    fallback = [],
    lineNo = 0,
    selected = false;
  let closed = false,
    tagged = false,
    active = false,
    wiping = false,
    ended = false,
    startBlock = false;
  let ignored = 0,
    retracted = 0,
    approx = 0,
    unknown = 0,
    arcCount = 0,
    declared = 0,
    layerHints = 0;
  let xKnown = false,
    yKnown = false,
    zKnown = false,
    layerHeight = 0;
  let ox = 0,
    oy = 0,
    oz = 0;
  const debt = [0, 0, 0, 0];
  const names = new Map();
  let object = 0;
  const append = (fromX, fromY, toX, toY, atZ) => {
    const distance = Math.hypot(toX - fromX, toY - fromY);
    if (distance < EPS) return;
    if (
      Math.max(
        Math.abs(fromX),
        Math.abs(fromY),
        Math.abs(toX),
        Math.abs(toY),
        Math.abs(atZ),
      ) > 5000
    )
      throw new Error("range");
    if (rows.length >= MAX_SEGMENTS) throw new Error("complex");
    const w = width || nominal;
    if (!width) approx++;
    const level = Math.round(atZ * 1000) / 1000;
    const row = {
      x0: fromX,
      y0: fromY,
      x1: toX,
      y1: toY,
      z: level,
      tool,
      w,
      line: lineNo,
      object,
    };
    rows.push(row);
    if (!areas.has(level)) areas.set(level, []);
    areas.get(level).push(row);
    lengths[tool] += distance;
    deposits[tool]++;
    xmin = Math.min(xmin, fromX - w / 2, toX - w / 2);
    ymin = Math.min(ymin, fromY - w / 2, toY - w / 2);
    xmax = Math.max(xmax, fromX + w / 2, toX + w / 2);
    ymax = Math.max(ymax, fromY + w / 2, toY + w / 2);
  };
  let next;
  for (let offset = 0; offset < text.length; offset = next + 1) {
    next = text.indexOf("\n", offset);
    if (next < 0) next = text.length;
    if (++lineNo > MAX_LINES || next - offset > 1048576)
      throw new Error("complex");
    let line = text.slice(offset, next).trim();
    if (!line) continue;
    if (line[0] === ";") {
      const note = line.slice(1).trim();
      let m;
      if ((m = /^filament_colour\s*=\s*(.+)$/i.exec(note)))
        colors = palette(m[1]);
      else if ((m = /^default_filament_colour\s*=\s*(.+)$/i.exec(note)))
        fallback = palette(m[1]);
      else if ((m = /^printer_settings_id\s*=\s*(.+)$/i.exec(note)))
        machine = m[1].slice(0, 96);
      else if ((m = /^generated by\s+(.{1,92}?)(?: on \d{4}|$)/i.exec(note)))
        generator = m[1];
      else if ((m = /^total layer number:\s*(\d+)/i.exec(note)))
        declared = +m[1];
      else if (
        (m = /^external perimeters extrusion width\s*=\s*([\d.]+)/i.exec(note))
      ) {
        if (+m[1] > 0.01 && +m[1] < 5) nominal = +m[1];
      } else if (/^EXECUTABLE_BLOCK_START/i.test(note)) startBlock = true;
      else if (/^EXECUTABLE_BLOCK_END/i.test(note)) ended = true;
      else if (/^(?:LAYER_CHANGE|CHANGE_LAYER)\b/i.test(note)) layerHints++;
      else if ((m = /^(?:TYPE|FEATURE):\s*(.+)/i.exec(note))) {
        role = m[1].trim();
        tagged = true;
      } else if ((m = /^(?:WIDTH|LINE_WIDTH):\s*([\d.]+)/i.exec(note))) {
        width = +m[1] > 0.01 && +m[1] < 6 ? +m[1] : 0;
      } else if ((m = /^(?:Z|Z_HEIGHT):\s*([+.\d-]+)/i.exec(note))) {
        layerHeight = Number(m[1]) || 0;
      } else if (/^WIPE_START/i.test(note)) wiping = true;
      else if (/^WIPE_END/i.test(note)) wiping = false;
      else if (/^stop printing object\b/i.test(note)) {
        active = false;
        closed = true;
      } else if ((m = /^(?:start )?printing object\s*(.*)/i.exec(note))) {
        active = true;
        closed = false;
        if (!names.has(m[1])) names.set(m[1], names.size + 1);
        object = names.get(m[1]);
      }
      continue;
    }
    if (ended) continue;
    line = line
      .split(";", 1)[0]
      .replace(/\([^()]*\)/g, " ")
      .trim()
      .replace(/^N\d+\s*/i, "");
    if (!line) continue;
    if (/^EXCLUDE_OBJECT_START\b/i.test(line)) {
      active = true;
      closed = false;
      continue;
    }
    if (/^EXCLUDE_OBJECT_END\b/i.test(line)) {
      active = false;
      closed = true;
      continue;
    }
    const tm = /^T\s*(-?\d+)(?:\s|$|\*)/i.exec(line);
    if (tm) {
      tool = +tm[1];
      selected = true;
      continue;
    }
    const act = /^ACTIVATE_EXTRUDER\s+EXTRUDER=extruder(\d*)\b/i.exec(line);
    if (act) {
      tool = Number(act[1] || 0);
      selected = true;
      continue;
    }
    const match = /^([GM])(\d+(?:\.\d+)?)(?=$|\s|[a-z]|\*)/i.exec(line);
    if (!match) continue;
    const cmd = match[1].toUpperCase(),
      op = +match[2];
    if (cmd === "M") {
      if (op === 82 || op === 83) relativeE = op === 83;
      continue;
    }
    if (op === 90 || op === 91) {
      relative = op === 91;
      continue;
    }
    if (op === 90.1 || op === 91.1) {
      absoluteIJ = op === 90.1;
      continue;
    }
    if (op === 20 || op === 21) {
      mode = op === 21 ? "mm" : "inch";
      continue;
    }
    if ([17, 18, 19].includes(op)) {
      plane = op;
      continue;
    }
    if (op === 28) {
      xKnown = false;
      yKnown = false;
      zKnown = false;
      ox = oy = oz = 0;
      continue;
    }
    if (![0, 1, 2, 3, 92].includes(op)) continue;
    if (mode !== "mm") throw new Error("units");
    const p = words(line.slice(match[0].length));
    if (op === 92) {
      if (!Object.keys(p).length) Object.assign(p, { X: 0, Y: 0, Z: 0, E: 0 });
      if ("X" in p) {
        if (xKnown) ox = x - p.X;
        else x = p.X;
        xKnown = true;
      }
      if ("Y" in p) {
        if (yKnown) oy = y - p.Y;
        else y = p.Y;
        yKnown = true;
      }
      if ("Z" in p) {
        if (zKnown) oz = z - p.Z;
        else z = p.Z;
        zKnown = true;
      }
      if ("E" in p) e = p.E;
      continue;
    }
    const beforeX = x,
      beforeY = y,
      beforeZ = z,
      known = xKnown && yKnown;
    if ("X" in p) {
      x = relative ? x + p.X : ox + p.X;
      if (!relative) xKnown = true;
    }
    if ("Y" in p) {
      y = relative ? y + p.Y : oy + p.Y;
      if (!relative) yKnown = true;
    }
    if ("Z" in p) {
      z = relative ? z + p.Z : oz + p.Z;
      if (!relative) zKnown = true;
    }
    if (!("E" in p)) continue;
    const relativeFlow = relative || relativeE;
    const delta = relativeFlow ? p.E : p.E - e;
    e = relativeFlow ? e + p.E : p.E;
    if (tool < 0 || tool >= 4) {
      if (delta > EPS && (active || OBJECT.test(role)) && !EXCLUDED.test(role))
        throw new Error("tool");
      continue;
    }
    const owed = debt[tool];
    debt[tool] = Math.max(0, owed - delta);
    // Orca splits retraction over wipe moves rounded to five decimals.
    if (debt[tool] < 0.00005) debt[tool] = 0;
    if (delta < -EPS) {
      retracted++;
      continue;
    }
    const curved = op === 2 || op === 3;
    const moving = curved || Math.hypot(x - beforeX, y - beforeY) > EPS;
    if (!moving || delta <= EPS) continue;
    if (!OBJECT.test(role) || closed || wiping) {
      if (!EXCLUDED.test(role) && !wiping && active && !closed) unknown++;
      ignored++;
      continue;
    }
    if (!known || !xKnown || !yKnown) throw new Error("position");
    if (Math.abs(z - beforeZ) > 0.005 && "Z" in p) throw new Error("nonplanar");
    if (!selected) warnings.add("inferredTool");
    if (owed > 0 && owed >= delta - EPS) {
      ignored++;
      continue;
    }
    const fraction = owed > EPS ? owed / delta : 0;
    if (fraction) warnings.add("partial");
    const level = zKnown ? z : layerHeight;
    if (!curved) {
      append(
        beforeX + (x - beforeX) * fraction,
        beforeY + (y - beforeY) * fraction,
        x,
        y,
        level,
      );
    } else {
      if (absoluteIJ || plane !== 17 || fraction) throw new Error("arc");
      let a = beforeX,
        b = beforeY;
      arcCount++;
      arc(a, b, x, y, p, op === 2, (u, v) => {
        append(a, b, u, v, level);
        a = u;
        b = v;
      });
    }
  }
  if (!rows.length || !tagged) throw new Error("noPaths");
  if (startBlock && !ended) throw new Error("incomplete");
  if (declared && layerHints && declared !== layerHints)
    warnings.add("layerCount");
  if (unknown) warnings.add("role");
  if (approx) warnings.add("width");
  if (!/snapmaker\s*u1\b/i.test(machine)) warnings.add("profile");
  const swatches = deposits.map((v, i) => colors[i] ?? fallback[i] ?? null);
  if (deposits.some((n, i) => n && !swatches[i])) warnings.add("colors");
  const layers = [...areas.keys()].sort((a, b) => a - b);
  return {
    rows,
    areas,
    layers,
    bounds: { xmin, ymin, xmax, ymax },
    meta: {
      generator,
      machine,
      swatches,
      lines: lineNo,
      paths: rows.length,
      layerCount: layers.length,
      deposited: deposits,
      lengths,
      ignored,
      retracted,
      approx,
      unknown,
      arcs: arcCount,
      objects: names.size,
      warnings: [...warnings],
    },
  };
}
