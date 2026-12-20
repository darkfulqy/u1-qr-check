import {
  labels,
  cases,
  responses,
  errors,
  limitations,
  helpText,
} from "./text.mjs";
import { pixels, atPixel } from "./raster.mjs";
import { groups, verdict, readerEvidence } from "./presentation.mjs";

const $ = (id) => document.getElementById(id);
const demos = JSON.parse($("trace-data").textContent);
const executable = new Blob([$("worker-code").textContent], {
  type: "text/javascript",
});
const scriptUrl = URL.createObjectURL(executable);
let lang = navigator.language.toLowerCase().startsWith("zh") ? 0 : 1;
let job,
  runner,
  seq = 0,
  timer,
  loading = false,
  error = "",
  demo = "lost",
  manual = false,
  shown = false;
let fileName = "",
  settings = {},
  plates = [],
  selected = -1,
  drag = null;
const choose = (zh, en) => (lang ? en : zh);
const t = (k) => labels[k][lang];
const put = (id, str) => {
  const value = String(str);
  if ($(id).textContent !== value) $(id).textContent = value;
};
const cleanName = (s) =>
  s
    .replace(/[\x00-\x1f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .slice(-92);
let lastGood = null,
  restoreFocus = "",
  requestType = "";

function node(tag, text, cls = "") {
  const v = document.createElement(tag);
  v.textContent = text ?? "";
  v.className = cls;
  return v;
}
function options(id, list, val) {
  $(id).replaceChildren();
  for (const [value, title] of list) $(id).append(new Option(title, value));
  $(id).value = val;
}
function resetSettings(face = "top") {
  settings = { face, layer: null };
  shown = false;
  manual = false;
  $("value").hidden = true;
  put("value", "");
}
function renderBar() {
  options(
    "demo",
    [
      ["", fileName ? t("upload") : t("tray")],
      ...cases.map((c) => [c[0], c[lang + 1]]),
    ],
    demo,
  );
  $("demo").options[0].disabled = true;
  $("plateLabel").hidden = plates.length < 2;
  options(
    "plate",
    [[-1, t("choose")], ...plates.map((name, i) => [i, name])],
    selected,
  );
  if ($("plate").options[0]) $("plate").options[0].disabled = true;
  put(
    "name",
    fileName ||
      (demo
        ? choose(
            "由 Snapmaker Orca 2.4.2 切片",
            "Sliced with Snapmaker Orca 2.4.2",
          )
        : ""),
  );
  $("clear").hidden = !fileName;
}
function renderNotice() {
  const message = error
    ? errors[error]?.[lang] || errors.format[lang]
    : loading
      ? t("loading")
      : job
        ? ""
        : plates.length > 1
          ? t("choose")
          : t("idle");
  put(
    "notice",
    message +
      (job && error
        ? choose(
            " 已恢复上一次成功的设置。",
            " The previous view was restored.",
          )
        : ""),
  );
  $("notice").dataset.error = String(!!error);
  $("readout").hidden = !job;
  $("readout").inert = loading;
  $("readout").setAttribute("aria-busy", String(loading));
  $("readout").style.opacity = loading ? ".56" : "1";
  $("plate").disabled = loading;
}
function done() {
  clearTimeout(timer);
  loading = false;
  drag = null;
  $("selection").hidden = true;
}
function fail(code, fatal = false) {
  done();
  error = Object.hasOwn(errors, code) ? code : "internal";
  if (fatal) {
    seq++;
    runner?.terminate();
    runner = null;
    plates = [];
    selected = -1;
    lastGood = null;
  }
  if (!fatal && requestType === "adjust" && lastGood && job) {
    settings = { ...lastGood.settings };
    manual = lastGood.manual;
    shown = false;
    paint();
  } else job = null;
  renderBar();
  renderNotice();
  if (job) recoverFocus();
}
function recoverFocus() {
  if (
    restoreFocus &&
    (!document.activeElement || document.activeElement === document.body)
  ) {
    const el = $(restoreFocus);
    if (el && !el.disabled) el.focus({ preventScroll: true });
    else $("top").focus({ preventScroll: true });
  }
  restoreFocus = "";
}
function start() {
  seq++;
  done();
  runner?.terminate();
  runner = null;
  job = null;
  plates = [];
  selected = -1;
  error = "";
  lastGood = null;
  restoreFocus = "";
  requestType = "";
  const own = seq;
  try {
    runner = new Worker(scriptUrl);
  } catch {
    fail("unsupported", true);
    return;
  }
  runner.onerror = () => {
    if (seq === own) fail("unsupported", true);
  };
  runner.onmessage = ({ data }) => {
    if (data.id !== seq) return;
    done();
    plates = data.choices || [];
    selected = data.selected ?? -1;
    if (data.type === "error") {
      fail(data.code);
      return;
    }
    job = data.type === "ready" ? data : null;
    if (job) lastGood = { settings: { ...settings }, manual };
    renderBar();
    renderNotice();
    if (job) {
      paint();
      recoverFocus();
    }
  };
}
function ask(type, payload) {
  if (!runner) return;
  requestType = type;
  restoreFocus = type === "adjust" ? document.activeElement?.id || "" : "";
  loading = true;
  error = "";
  shown = false;
  $("value").hidden = true;
  put("value", "");
  renderNotice();
  const id = ++seq;
  const w = runner;
  w.onerror = () => {
    if (seq === id) fail("unsupported", true);
  };
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (seq === id) fail("slow", true);
  }, 30000);
  try {
    w.postMessage(
      { id, type, payload, options: settings },
      payload instanceof ArrayBuffer ? [payload] : [],
    );
  } catch {
    fail("internal", true);
  }
}
function useDemo(name) {
  const c = cases.find((q) => q[0] === name);
  if (!c) return;
  fileName = "";
  demo = name;
  resetSettings(c[4]);
  $("expected").value = c[3];
  start();
  renderBar();
  ask("demo", demos[name]);
}
async function openFile(file) {
  if (!file) return;
  fileName = cleanName(file.name);
  demo = "";
  resetSettings();
  $("expected").value = "";
  start();
  renderBar();
  if (!runner) return;
  if (!file.size || file.size > 48 * 1024 * 1024) {
    fail("size");
    return;
  }
  const current = seq;
  loading = true;
  renderNotice();
  try {
    const data = await file.arrayBuffer();
    if (seq === current) ask("open", data);
  } catch {
    if (seq === current) fail("format");
  }
}
function adjust(changes) {
  if (!job || loading) return;
  settings = { ...settings, ...changes };
  ask("adjust");
}
function disclosure() {
  const r = job.result;
  const text =
    r.nominal?.value ?? (!r.nominal ? r.options[0]?.decoded.value : null);
  $("decoded").hidden = !text || r.ambiguous || r.tools.length < 2;
  put(
    "payloadLabel",
    r.nominal
      ? shown
        ? t("shown")
        : t("decodeLabel")
      : shown
        ? t("altShown")
        : t("candidateLabel"),
  );
  put("reveal", shown ? t("hide") : t("show"));
  $("value").hidden = !shown;
  put("value", shown && text ? text : "");
}
function outcome() {
  const r = job.result;
  const which = verdict(r, $("expected").value);
  const [header, info, grade] = responses[which];
  const uncertain = job.meta.warnings.length > 0 || manual;
  const tag = uncertain && grade === "ok" ? "warn" : grade;
  $("verdict").dataset.grade = tag;
  put("symbol", tag === "ok" ? "✓" : tag === "warn" ? "!" : "×");
  const prefix = manual
    ? choose("模拟配色 · ", "Simulation · ")
    : job.meta.warnings.includes("colors")
      ? choose("含默认配色 · ", "Assumed colours · ")
      : "";
  put("reason", prefix + header[lang]);
  const caveat = manual
    ? choose(
        "只改了屏幕配色，原切片未变。",
        "Only the preview changed. The original slice is unchanged.",
      )
    : job.meta.warnings.length
      ? t("uncertain")
      : "";
  put("explanation", [info[lang], caveat].filter(Boolean).join(" "));
  const total = r.actual.readings.length;
  put("jcount", r.actual.hits + "/" + total);
  put("zcount", r.actual.independentHits + "/" + total);
  disclosure();
}
const mapColours = ["#EBC375", "#09585D", "#BB532B", "#6C62A8"];
const bw = (mask) =>
  [0, 1, 2, 3].map((i) => (mask & (1 << i) ? "#112027" : "#FAFAF7"));
function draw(id, colors, label) {
  const canvas = $(id),
    s = job.result.surface;
  canvas.width = s.size;
  canvas.height = s.size;
  canvas
    .getContext("2d")
    .putImageData(new ImageData(pixels(s, colors), s.size, s.size), 0, 0);
  canvas.setAttribute("aria-label", label);
}
function renderPalette() {
  const { result: r, meta } = job,
    s = r.surface,
    best = r.options[0];
  const guesses = r.tools.some((i) => !meta.swatches[i]);
  put(
    "paletteNote",
    (guesses && !manual ? t("paletteMissing") + " " : "") + t("slider"),
  );
  const active = meta.deposited
    .map((v, i) => (v ? i : -1))
    .filter((i) => i >= 0);
  const sum = s.counts.reduce((a, b) => a + b, 0);
  $("tools").replaceChildren();
  for (const tool of active) {
    const line = node("label", null, "tool"),
      sw = node("input");
    sw.type = "color";
    sw.id = "spool-" + tool;
    sw.value = r.colors[tool];
    sw.setAttribute("aria-label", "T" + tool + " " + t("palette"));
    const val = node("code", r.colors[tool].toUpperCase());
    sw.oninput = () => {
      val.textContent = sw.value.toUpperCase();
    };
    sw.onchange = () => {
      const colors = [...r.colors];
      colors[tool] = sw.value.toUpperCase();
      manual = true;
      adjust({ colors });
    };
    const amount = node(
      "small",
      sum ? ((s.counts[tool] / sum) * 100).toFixed(1) + "%" : "—",
    );
    line.append(sw, node("b", "T" + tool), val, amount);
    $("tools").append(line);
  }
  $("reset").disabled = !manual;
  $("try").hidden = !best || r.ambiguous;
  let tip = best
    ? choose(
        "深色 " + groups(best.mask) + "　浅色 " + groups(best.light),
        "Dark " + groups(best.mask) + " · Light " + groups(best.light),
      )
    : t("quiet");
  if (best && !r.nominal) {
    const pairs = [];
    for (const i of r.tools)
      for (const j of r.tools) {
        if (
          i >= j ||
          r.colors[i] !== r.colors[j] ||
          Boolean(best.mask & (1 << i)) === Boolean(best.mask & (1 << j))
        )
          continue;
        pairs.push("T" + i + " / T" + j);
      }
    if (pairs.length)
      tip =
        choose(
          pairs.join("、") + " 现在同色。可尝试以下分组。",
          pairs.join(", ") + " share a colour. Try this split. ",
        ) +
        " " +
        tip;
  }
  put("grouping", tip);
  if (best) {
    const joined = bw(best.mask);
    const same = r.tools.every((i) => r.colors[i] === joined[i]);
    put(
      "try",
      same
        ? choose("已使用对照色", "Contrast applied")
        : choose("试用这组深浅配色", "Try these colours"),
    );
    $("try").disabled = same;
  }
  put("primaryTag", manual ? t("manual") : guesses ? t("guess") : t("spec"));
}
function paint() {
  if (!job) return;
  const { result: r, meta, layers } = job;
  const { surface: s, actual } = r,
    best = r.options[0];
  const fmt = new Intl.NumberFormat(lang ? "en-US" : "zh-CN");
  const top = s.face === "top";
  $("top").setAttribute("aria-pressed", String(top));
  $("bottom").setAttribute("aria-pressed", String(!top));
  $("uncrop").hidden = !settings.region;
  options(
    "layer",
    [
      ["", t("all")],
      ...layers.map((z) => [
        z,
        "Z " + z.toFixed(3).replace(/0+$/, "").replace(/\.$/, "") + " mm",
      ]),
    ],
    s.layer ?? "",
  );
  draw("imageA", r.colors, t("current"));
  draw(
    "imageB",
    best ? bw(best.mask) : mapColours,
    best ? t("proof") : t("plain"),
  );
  put("rightCaption", best ? t("proof") : t("plain"));
  put(
    "altTag",
    best
      ? "jsQR " + best.samples.hits + "/" + best.samples.readings.length
      : r.tools.map((i) => "T" + i).join(" · "),
  );
  put(
    "leftInfo",
    choose("渲染尺寸 ", "Rendered at ") +
      s.size +
      " px · " +
      "jsQR " +
      (actual.readings[0].read ? "✓" : "–") +
      " · ZXing " +
      (actual.readings[0].zxing ? "✓" : "–"),
  );
  put(
    "rightInfo",
    choose("jsQR 读出的深浅分组 ", "Readable splits with jsQR ") +
      r.options.length +
      " / " +
      r.checks,
  );
  put("coordinate", t("probe"));
  const b = s.region;
  const facts = [
    [
      t("plateDim"),
      (b.xmax - b.xmin).toFixed(1) +
        " × " +
        (b.ymax - b.ymin).toFixed(1) +
        " mm",
    ],
    [t("layers"), s.layer == null ? layers.length : 1],
    [t("heads"), r.tools.length + " / 4"],
    [t("paths"), fmt.format(meta.paths)],
  ];
  $("stats").replaceChildren(
    ...facts.map(([key, v]) => {
      const outer = node("span", key);
      outer.append(node("strong", v));
      return outer;
    }),
  );
  const table = $("samples");
  table.replaceChildren(
    node("span", "px", "rl"),
    ...actual.readings.map((q) => node("span", q.side)),
  );
  for (const [key, reader] of [
    ["read", "jsQR"],
    ["zxing", "ZXing"],
  ]) {
    table.append(node("span", reader, "rl"));
    for (const step of actual.readings) {
      const hit = step[key],
        v = node("span", hit ? "✓" : "–", hit ? "hit" : "miss");
      v.setAttribute(
        "aria-label",
        reader + " " + step.side + " px " + (hit ? t("read") : t("miss")),
      );
      table.append(v);
    }
  }
  put(
    "scanNote",
    choose(
      "每列为同一码面缩放到该尺寸后的读数，不代表实物扫码成功率。",
      "Each column tests a different rendering size. Counts are not physical scan rates.",
    ),
  );
  $("sensitivity").replaceChildren(
    ...r.trials.map((tr) => {
      const m = node("div", null, "meter"),
        track = node("i"),
        fill = node("b");
      fill.style.width = (tr.hits / actual.readings.length) * 100 + "%";
      track.append(fill);
      m.append(
        node("span", Math.round(tr.factor * 100) + "%"),
        track,
        node("span", tr.hits + "/" + actual.readings.length),
      );
      return m;
    }),
  );
  put(
    "provenance",
    [
      demo ? t("source") : t("openFile"),
      meta.generator,
      meta.machine || t("unknownModel"),
      choose(
        "源文件 " + fmt.format(meta.lines) + " 行",
        fmt.format(meta.lines) + " source lines",
      ),
      choose(
        "已排除 " + fmt.format(meta.ignored) + " 条非模型或非沉积移动",
        fmt.format(meta.ignored) + " non-part or non-depositing moves excluded",
      ),
    ]
      .filter(Boolean)
      .join("  ·  "),
  );
  put(
    "warnings",
    [...meta.warnings.map((k) => limitations[k]?.[lang]), t("resetView")]
      .filter(Boolean)
      .join(" · "),
  );
  renderPalette();
  outcome();
}
function local(e, el) {
  const r = el.getBoundingClientRect(),
    s = job.result.surface.size;
  const cut = (v) => Math.min(s - 1, Math.max(0, Math.floor(v)));
  return [
    cut(((e.clientX - r.left) * s) / r.width),
    cut(((e.clientY - r.top) * s) / r.height),
  ];
}
function hover(e) {
  if (!job || loading) return;
  const el = e.currentTarget,
    [x, y] = local(e, el),
    s = job.result.surface;
  const pt = atPixel(s, x, y);
  put(
    "coordinate",
    "X " +
      pt.x.toFixed(2) +
      "  Y " +
      pt.y.toFixed(2) +
      " mm · " +
      (pt.line
        ? "T" + pt.tool + " · " + t("line") + " " + pt.line
        : t("noMark")),
  );
  if (drag && el === $("imageA")) {
    const p = el.getBoundingClientRect(),
      panel = $("leftPanel").getBoundingClientRect(),
      k = p.width / s.size;
    const box = $("selection");
    box.hidden = false;
    Object.assign(box.style, {
      left: p.left - panel.left + Math.min(x, drag[0]) * k + "px",
      top: p.top - panel.top + Math.min(y, drag[1]) * k + "px",
      width: Math.abs(x - drag[0]) * k + "px",
      height: Math.abs(y - drag[1]) * k + "px",
    });
  }
}
for (const canvas of [$("imageA"), $("imageB")]) {
  canvas.onpointermove = hover;
  canvas.onpointerleave = () => {
    if (!drag) put("coordinate", t("probe"));
  };
}
$("imageA").onpointerdown = (e) => {
  if (!job || loading || e.button !== 0) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = local(e, e.currentTarget);
  hover(e);
};
$("imageA").onpointercancel = () => {
  drag = null;
  $("selection").hidden = true;
};
$("imageA").onpointerup = (e) => {
  if (!drag || !job) return;
  const a = drag,
    [x, y] = local(e, e.currentTarget),
    s = job.result.surface;
  drag = null;
  $("selection").hidden = true;
  if (Math.abs(x - a[0]) < 20 || Math.abs(y - a[1]) < 20) return;
  const p = atPixel(s, ...a),
    q = atPixel(s, x, y);
  const region = {
    xmin: Math.min(p.x, q.x),
    xmax: Math.max(p.x, q.x),
    ymin: Math.min(p.y, q.y),
    ymax: Math.max(p.y, q.y),
  };
  if (Math.max(region.xmax - region.xmin, region.ymax - region.ymin) >= 0.5)
    adjust({ region });
};
$("uncrop").onclick = () => adjust({ region: undefined });
$("top").onclick = () => {
  if (settings.face !== "top") adjust({ face: "top" });
};
$("bottom").onclick = () => {
  if (settings.face !== "bottom") adjust({ face: "bottom" });
};
$("layer").onchange = (e) =>
  adjust({ layer: e.target.value === "" ? null : +e.target.value });
$("reset").onclick = () => {
  manual = false;
  adjust({ colors: undefined });
};
$("try").onclick = () => {
  const best = job?.result.options[0];
  if (best) {
    manual = true;
    adjust({ colors: bw(best.mask) });
  }
};
$("expected").oninput = () => {
  if (job && !loading) outcome();
};
$("reveal").onclick = () => {
  shown = !shown;
  disclosure();
};
$("demo").onchange = (e) => useDemo(e.target.value);
$("open").onclick = () => $("file").click();
$("file").onchange = (e) => {
  openFile(e.target.files[0]);
  e.target.value = "";
};
$("clear").onclick = () => {
  seq++;
  runner?.terminate();
  runner = null;
  done();
  resetSettings();
  fileName = "";
  plates = [];
  selected = -1;
  job = null;
  error = "";
  demo = "";
  $("expected").value = "";
  for (const key of ["imageA", "imageB"]) $(key).width = $(key).width;
  lastGood = null;
  requestType = "";
  restoreFocus = "";
  $("tools").replaceChildren();
  put("provenance", "");
  renderBar();
  renderNotice();
};
$("plate").onchange = (e) => {
  if (!runner || +e.target.value < 0) return;
  job = null;
  resetSettings();
  $("expected").value = "";
  ask("plate", +e.target.value);
};
$("download").onclick = () => {
  if (!job || loading) return;
  const content = JSON.stringify(
    readerEvidence(job, $("expected").value, manual),
    null,
    2,
  );
  const url = URL.createObjectURL(
    new Blob([content], { type: "application/json" }),
  );
  const a = node("a");
  a.download = "u1-qr-check.json";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
document.ondragover = (e) => {
  if (e.dataTransfer?.types.includes("Files")) {
    e.preventDefault();
    $("drop").hidden = false;
  }
};
document.ondragleave = (e) => {
  if (!e.relatedTarget) $("drop").hidden = true;
};
document.ondrop = (e) => {
  e.preventDefault();
  $("drop").hidden = true;
  if (e.dataTransfer.files.length === 1) openFile(e.dataTransfer.files[0]);
  else if (e.dataTransfer.files.length > 1) {
    $("clear").click();
    fail("onefile");
  }
};
function language() {
  document.documentElement.lang = lang ? "en" : "zh-CN";
  for (const el of document.querySelectorAll("[data-label]"))
    el.textContent = t(el.dataset.label);
  $("expected").placeholder = t("placeholder");
  put("language", lang ? "中文" : "EN");
  $("language").lang = lang ? "zh-CN" : "en";
  renderBar();
  renderNotice();
  if (!loading) paint();
}
$("language").onclick = () => {
  lang = 1 - lang;
  language();
};
function modal(isHelp) {
  put("modalTitle", t(isHelp ? "help" : "libraries"));
  $("credits").hidden = isHelp;
  $("manual").hidden = !isHelp;
  if (isHelp)
    $("manual").replaceChildren(
      ...helpText.flatMap(([k, v]) => [
        node("h3", k[lang]),
        node("p", v[lang]),
      ]),
    );
  $("modal").showModal();
}
$("help").onclick = () => modal(true);
$("licenses").onclick = () => modal(false);
$("close").onclick = () => $("modal").close();
window.onpagehide = (e) => {
  if (!e.persisted) {
    runner?.terminate();
    URL.revokeObjectURL(scriptUrl);
  }
};
language();
useDemo("lost");
