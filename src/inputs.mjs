// Load only sliced plate text into memory. No profile, post-processor or URL in a project is run.
import { unzipSync, unzlibSync, strFromU8 } from "fflate";
const MAX = 48 * 1024 * 1024;
export function listPlates(bytes) {
  const plates = [];
  if (!bytes?.length || bytes.length > MAX) throw new Error("size");
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const names = new Set();
    try {
      unzipSync(bytes, {
        filter: (file) => {
          if (
            /\.gcode$/i.test(file.name) &&
            !file.name.startsWith("__MACOSX/")
          ) {
            if (
              names.has(file.name) ||
              file.name.length > 400 ||
              plates.length >= 48
            )
              throw new Error("archive");
            names.add(file.name);
            plates.push({
              type: "plate",
              entry: file.name,
              size: file.originalSize,
            });
          }
          return false;
        },
      });
    } catch {
      throw new Error("archive");
    }
    if (!plates.length) throw new Error("unsliced");
    return plates.sort((a, b) =>
      a.entry.localeCompare(b.entry, "en", { numeric: true }),
    );
  }
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return [{ type: "gzip" }];
  return [{ type: "text" }];
}

export async function readPlate(bytes, plate) {
  if (!plate || !bytes.length || bytes.length > MAX) throw new Error("size");
  let body = bytes;
  if (plate.type === "plate") {
    if (!Number.isSafeInteger(plate.size) || !plate.size || plate.size > MAX)
      throw new Error("size");
    try {
      body = unzipSync(bytes, {
        filter: (f) => f.name === plate.entry && f.originalSize === plate.size,
      })[plate.entry];
    } catch {
      throw new Error("archive");
    }
    if (!body || body.length !== plate.size) throw new Error("archive");
  } else if (plate.type === "gzip") {
    if (!globalThis.DecompressionStream) throw new Error("gzip");
    const decoder = new TextDecoder();
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    const reader = stream.getReader();
    let count = 0,
      parts = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        count += value.byteLength;
        if (count > MAX) {
          await reader.cancel();
          throw new Error("size");
        }
        parts.push(decoder.decode(value, { stream: true }));
      }
    } catch (e) {
      throw new Error(e.message === "size" ? "size" : "archive");
    }
    return parts.join("") + decoder.decode();
  }
  return new TextDecoder().decode(body);
}

// The bundled examples are non-executable path traces. They have no QR bitmap or decoded text.
export function bundledJob(base64) {
  const data = Uint8Array.from(atob(base64), (x) => x.charCodeAt(0));
  const { meta, bounds, paths } = JSON.parse(strFromU8(unzlibSync(data)));
  const areas = new Map(),
    rows = [];
  for (const [x0, y0, x1, y1, z, w, tool, line, object] of paths) {
    const row = { x0, y0, x1, y1, z, w, tool, line, object };
    rows.push(row);
    if (!areas.has(z)) areas.set(z, []);
    areas.get(z).push(row);
  }
  return {
    meta,
    bounds,
    rows,
    areas,
    layers: [...areas.keys()].sort((a, b) => a - b),
  };
}
