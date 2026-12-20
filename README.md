# U1 QR Check

A browser tool for checking QR labels in Snapmaker U1 slices. It reads the paths a slicer actually emitted and reconstructs the top face or the underside. Two QR readers compare what is visible at six render sizes. A separate contrast test can show which tool assignments hide part of a symbol.

## Try it offline

**[Download U1 QR Check for offline use](https://github.com/darkfulqy/u1-qr-check/releases/download/v0.1.0/u1-qr-check.html)** · [Release and checksum](https://github.com/darkfulqy/u1-qr-check/releases/tag/v0.1.0) · [Validation report](REPORT.md)

Save the HTML file and open it in a current desktop browser. Eight examples are built in. No installation, login, printer, or network access is needed to try them. The examples come from sliced geometry. No physical U1 prints have been tested.

To build the file yourself, install Node.js 22 and run these commands from the project root.

~~~sh
npm ci --ignore-scripts
npm test
npm run build
~~~

Open `dist/index.html`. The release asset `u1-qr-check.html` is that file renamed, with no further changes. To verify your download, put the release's `SHA256SUMS.txt` in the same directory and run `shasum -a 256 -c SHA256SUMS.txt` on macOS or `sha256sum -c SHA256SUMS.txt` on Linux. On Windows you can compare `Get-FileHash .\u1-qr-check.html -Algorithm SHA256` with the published hash.

For an optional browser check, run `npm run check:browser` with Chrome installed or set `CHROME_PATH` to a Chromium executable. The app works from a local file, uses a dedicated browser worker and needs no server or printer connection. Choose 中文 or EN in the top bar.

1. Start with **Three tools · two matching spools**. T0 and T2 use the same off-white. Neither reader decodes the selected palette.
2. The second panel tries grouping the visible toolpaths into light and dark areas. It finds one readable split among three choices. Change T2 to `#0C6775`. Both readers now recover `U1-BIN-042` on at least one scale. This changes only the screen preview. It leaves the original slice untouched.
3. Open **Four tools · one reader succeeds**. Only one reader succeeds at one scale. Use **Bed-facing label** to try a mirrored underside and **Blank plate** as a negative control.

## Inspect a slice

- Load a commented Snapmaker Orca `.gcode`, `.gcode.gz`, or a sliced `.gcode.3mf` containing one or more G-code entries. Choose a plate when prompted. The file limit is 48 MiB, also applied per uncompressed plate.
- Select the face that will be seen by the scanner. Inspect a single height or drag a rectangle over one label in the left preview. Hover a deposited pixel to see its nominal XY location, tool and G-code line number.
- Verify the spool colours against the actual tool assignment. Enter expected text only if desired. Spaces, punctuation and case count. Decoding happens before comparison with your expected text.
- The evidence download omits the file, filename, decoded content and expected text. It includes the selected plate ordinal, crop coordinates, colours, visible area counts and reader outcomes. Keep the original file separately to reproduce a run. A QR pattern visible in a screenshot can reveal its contents.

## What is measured

The app treats a positive model extrusion as a round-ended stroke with the recorded nominal line width. It follows T0–T3, the XY and extrusion coordinate modes, coordinate resets, linear segments and supported planar arcs. It discards known purge, support and wipe features. Highest or lowest visible strokes supply the face colours. The underside also mirrors X.

The projected face is rendered at 528 pixels square. Area averaging gives five smaller views down to 66 pixels. jsQR and ZXing both read the selected palette. jsQR alone tests alternative tool groupings and nominal width variations. Counts across scales describe one modelled face. They cannot establish the likelihood of a successful physical scan.

This tool does not run G-code, send jobs to printers or open QR links. It does not model nozzle motion, flow, filament translucency, lighting or camera optics. Grey fills places with no recorded material. Physical validation is still needed.

## Reproduce the evidence

See [the validation report](REPORT.md) for the 33 sliced coupons, known failure cases, geometry cross-checks and CLI reproduction steps. Eight compact [path traces](demo) are included. The other 25 cases can be regenerated with the supplied fixture manifest and an official slicer. The traces contain geometry, source line numbers and selected metadata without printable machine commands or pre-rendered QR images. For an offline replay of just those eight traces, run the following.

~~~sh
node tools/benchmark.mjs
~~~

[Third-party components](THIRD_PARTY.md) include the QR readers, compression library and QR matrix generator used to construct test coupons. Snapmaker U1 and Snapmaker Orca identify the target printer and slicer. This independent project has no affiliation with or endorsement from Snapmaker.

## License

The project code, synthetic fixtures and published measurements are available under the [Apache License 2.0](LICENSE). The offline file includes this license and the [notices for bundled components](THIRD_PARTY.md).
