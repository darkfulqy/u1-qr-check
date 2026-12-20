import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import { zipSync, strToU8 } from "fflate";
import { cases } from "../src/text.mjs";

const records = JSON.parse(
  fs.readFileSync(new URL("../report.json", import.meta.url), "utf8"),
);
const executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(
  executablePath ? { executablePath } : { channel: "chrome" },
);
try {
  const page = await browser.newPage({
    offline: true,
    locale: "en-US",
    viewport: { width: 1280, height: 900 },
  });
  const unexpected = [];
  page.on("request", (r) => {
    if (!/^(blob|file|data):/.test(r.url())) unexpected.push("network request");
  });
  page.on("pageerror", (e) => unexpected.push(e.message));
  page.setDefaultTimeout(12000);
  const ready = () =>
    page.locator("#readout:not([hidden])[aria-busy=false]").waitFor();
  const read = (id) => page.locator("#" + id).innerText();
  await page.goto(new URL("../dist/index.html", import.meta.url).href);
  await ready();
  for (const [name] of cases) {
    await page.locator("#demo").selectOption(name);
    await ready();
    const record = records.find((r) => r.name === name);
    assert.equal(
      await read("jcount"),
      record.jsQR.filter(Boolean).length + "/6",
      name,
    );
    assert.equal(
      await read("zcount"),
      record.zxing.filter(Boolean).length + "/6",
      name,
    );
  }
  await page.locator("#demo").selectOption("lost");
  await ready();
  await page.locator("#try").click();
  await ready();
  assert.ok((await read("reason")).includes("Simulation"));
  assert.equal(
    await page.locator("#verdict").getAttribute("data-grade"),
    "warn",
  );
  await page.locator("#expected").fill("different");
  assert.match(await read("reason"), /different text/i);
  // A tiny geometric path example with no printer preamble or complete job.
  const line = strToU8(
    "T0\nG90\nG1 X0 Y0\nM83\n;TYPE:Outer wall\n;WIDTH:.4\nG1 X20 Y20 E1",
  );
  const bytes = zipSync({
    "Metadata/plate_2.gcode": line,
    "Metadata/plate_10.gcode": line,
  });
  await page.locator("#file").setInputFiles({
    name: "coupons.3mf",
    mimeType: "application/zip",
    buffer: Buffer.from(bytes),
  });
  await page.locator("#plateLabel").waitFor();
  assert.ok(await page.locator("#readout").isHidden());
  await page.locator("#plate").selectOption("0");
  await ready();
  assert.equal(await page.locator("#expected").inputValue(), "");
  assert.match(await read("reason"), /One visible tool/i);
  await page.locator("#clear").click();
  assert.ok(await page.locator("#readout").isHidden());
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 840 });
    await page.locator("#demo").selectOption("split4");
    await ready();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
    await page.locator("#language").click();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      true,
    );
  }
  assert.deepEqual(unexpected, []);
  console.log("Offline checks passed with Chromium " + browser.version());
} finally {
  await browser.close();
}
