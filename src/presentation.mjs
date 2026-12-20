export function verdict(result, expected = "") {
  const { nominal, options, ambiguous, tools } = result;
  if (ambiguous) return "ambiguous";
  if (!tools.length) return "empty";
  if (tools.length === 1) return "one";
  if (nominal) {
    if (nominal.value === null) return "binary";
    if (expected !== "" && nominal.value !== expected) return "different";
    if (!result.both) return "fragile";
    return expected !== "" ? "match" : "read";
  }
  if (options.length)
    return expected !== "" && options[0].decoded.value !== expected
      ? "differentGeometry"
      : "contrast";
  return "unknown";
}

export function groups(mask) {
  return [0, 1, 2, 3]
    .filter((i) => mask & (1 << i))
    .map((n) => "T" + n)
    .join(" + ");
}

export function readerEvidence(data, expected = "", manual = false) {
  const { result: r, meta, bounds } = data;
  return {
    format: "u1-qr-check/v1",
    version: "0.1.0",
    decoders: { jsQR: "1.4.0", ZXing: "0.21.3" },
    units: "mm",
    kind: "digital_projection_only",
    plateOrdinal: data.selected >= 0 ? data.selected + 1 : null,
    sourceKind: data.selected >= 0 ? "user" : "demo",
    renderSize: r.surface.size,
    face: r.surface.face,
    sliceZ: r.surface.layer,
    crop: r.surface.region,
    modelBounds: bounds,
    pathSegments: meta.paths,
    sourceLayers: meta.layerCount,
    visibleTools: r.tools,
    visiblePixels: r.surface.counts,
    palette: r.colors,
    paletteEdited: manual,
    paletteSource: manual
      ? "simulation"
      : meta.warnings.includes("colors")
        ? "assumed"
        : "declared",
    warnings: meta.warnings,
    outcome: verdict(r, expected),
    targetSupplied: expected !== "",
    perSide: r.actual.readings.map((q) => ({
      side: q.side,
      jsQR: q.read,
      ZXing: q.zxing,
    })),
    agreeOnValue: r.both && !r.ambiguous,
    scaleConflict: r.ambiguous,
    brightnessTests: r.checks,
    brightnessResults: r.options.map((v) => ({
      dark: groups(v.mask),
      light: groups(v.light),
      hits: v.samples.hits,
    })),
    widthSensitivity: r.trials.map((s) => ({
      factor: s.factor,
      jsQRHits: s.hits,
      sameValue: s.consistent,
    })),
  };
}
