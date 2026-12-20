import { listPlates, readPlate, bundledJob } from "./inputs.mjs";
import { parseGcode } from "./gcode.mjs";
import { inspect } from "./scan.mjs";

let job = null,
  bytes = null,
  plates = [],
  selected = -1;
const basename = (name) =>
  name
    .split(/[\\/]/)
    .pop()
    .replace(/[\x00-\x1f\u202a-\u202e\u200e\u200f\u2066-\u2069]/g, "")
    .slice(-72);
const readable = () =>
  plates.map((v, i) => (v.entry ? basename(v.entry) : "Plate " + (i + 1)));

self.onmessage = async (event) => {
  const { id, type, options = {}, payload } = event.data;
  try {
    if (type === "demo") {
      plates = [];
      bytes = null;
      selected = -1;
      job = bundledJob(payload);
    } else if (type === "open") {
      job = null;
      selected = -1;
      bytes = new Uint8Array(payload);
      plates = listPlates(bytes);
      if (plates.length > 1) {
        self.postMessage({ id, type: "choose", choices: readable() });
        return;
      }
      selected = 0;
      job = parseGcode(await readPlate(bytes, plates[selected]));
      bytes = null;
    } else if (type === "plate") {
      job = null;
      selected = Number(payload);
      if (!bytes || !plates[selected]) throw new Error("archive");
      job = parseGcode(await readPlate(bytes, plates[selected]));
    } else if (type !== "adjust") throw new Error("format");
    if (!job) throw new Error("format");
    const result = inspect(job, options);
    const { ids, lines } = result.surface;
    self.postMessage(
      {
        type: "ready",
        id,
        result,
        choices: readable(),
        selected,
        meta: job.meta,
        layers: job.layers,
        bounds: job.bounds,
      },
      [ids.buffer, lines.buffer],
    );
  } catch (e) {
    self.postMessage({
      type: "error",
      id,
      code: e.message,
      choices: readable(),
      selected,
    });
  }
};
