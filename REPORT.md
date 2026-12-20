# Reconstructing QR labels from U1 slices

## Result

The evaluation used 33 original, computer-generated test coupons sliced with [Snapmaker Orca 2.4.2](https://github.com/Snapmaker/OrcaSlicer/releases/tag/v2.4.2) on macOS 26.5 ARM64. There were **no physical prints**. The unit of observation is a sliced file. A read counts if a decoder returned the intended text on one or more render sizes for the selected face and file palette.

Of 31 designs with a QR label, both readers returned the target text for 26, only jsQR did for one and neither did for four. The two separate blank controls produced no reads. At the original 528-pixel view alone, jsQR read 7 files and ZXing read 8. The two readers need not succeed at the same size. These observations describe digital projections, not camera scan rates.

| Set | Marked | Both matched | jsQR only | No read on marked label | Blank controls | False reads on blanks |
|---|---:|---:|---:|---:|---:|---:|
| Initial | 24 | 21 | 1 | 2 | 1 | 0 |
| Additional designs | 7 | 5 | 0 | 2 | 1 | 0 |
| Total | 31 | 26 | 1 | 4 | 2 | 0 |

The initial set helped tune the viewer. The eight additional designs were specified after the two readers were integrated. All non-empty texts returned by either reader on the selected face matched the intended value. Three initial files and three additional files returned nothing. Their match field is null. The nonblank designs use ten distinct texts in all. Related designs and scales are correlated, so these counts should not be interpreted as estimates for other labels.

Machine-readable results are in [report.json](report.json) and [follow-up.json](follow-up.json). Each row includes the input digest, the visible tool mask digest, the requested tool count, nominal results in descending render size and separate jsQR width checks. The six sizes are 528, 264, 176, 132, 88 and 66 pixels.

## Observations and controls

- **Same projection, different colours.** In `sample` and `lost` the 528-pixel visible tool masks are identical. The underlying G-code ordering is not identical. In `lost`, T0 and T2 have the same colour. Both readers return no result. Grouping T1 and T2 as dark against T0 as light recovers the intended text with jsQR. As a separate [palette test](test/readout.test.mjs), changing only T2 to `#0C6775` yields the exact target text on two of the six sizes in jsQR and on one in ZXing. A second three-tool coupon, `muted`, produces the same class of outcome.
- **Thin detail.** Neither `tiny` (0.25 mm cell pitch) nor `fine` (0.21 mm) decodes. The software cannot restore paths missing from a slice. These examples do not establish a universal minimum pitch.
- **Blank controls.** Neither reader returned a code on `blank` or `empty`.
- **One reader only.** On the four-tool `split4` case jsQR succeeds only at 88 pixels. ZXing finds nothing at any of the six sizes. The app labels this outcome separately.
- **Scale matters.** Narrow seams and holes remain visible in some nominal strokes. A smaller, area-averaged render can be easier to decode. The software keeps each observation separate.
- **Geometry cross-check.** The 441 cell centres in the two-tool `duo160` projection agree with the independent input matrix. An internal consistency check also links occupied pixels in the eight example traces to their corresponding tool and source line.

## Browser checks

Chromium 156.0.8078.4, Firefox 153.0 and WebKit 26.5 each replayed all eight embedded examples and the two-colour sliced 3MF through a local file. Both decoder counts matched across engines. Chromium and Firefox used the browser automation offline mode. WebKit blocked local file navigation in that mode, so the WebKit run allowed local resources and denied external requests. WebKit is an engine check, not a test in the Safari app.

The Chromium workflow also covered a multi-plate archive, a gzip file, file replacement, crop reset, English and Chinese text, and a JSON export that excludes the target and decoded text. Additional tests simulated a worker timeout and a failed recalculation, then checked a fresh import. No printer was connected.

## How the data was produced

The bundled U1 0.4 mm machine, 0.20 mm Standard process and Generic PLA presets were resolved through their inheritance chains. The default initial layer in these outputs is 0.25 mm. The QR cells are generated as small solid bodies with the requested tool assignment. A plate below or above the bodies provides the backing. Four empty cells surround the code. Test labels use QR error correction level M. No post-processing scripts were used.

The CLI returned zero and emitted a G-code plate for every coupon. It also logged an exclusion-triangle rendering error in all 33 runs and a support spot warning in 31. These diagnostics were retained in the local run notes. [Diagnostic counts and sliced container checks](export-checks.json) include the outcomes and source digests for those extra runs. The [slicer source](https://github.com/Snapmaker/OrcaSlicer/blob/v2.4.2/src/slic3r/GUI/PartPlate.cpp#L748-L754) identifies the first message with the excluded-area display mesh. The checks cover the emitted extrusion paths only. Two additional exports of existing cases as sliced 3MF archives produced the expected tool counts and outcomes despite a headless thumbnail warning. They are excluded from the 33-file total.

## Replay or reslice

The app needs Node.js 22 for development. The test suite compares the eight embedded examples with the published face digests, per-size decoder results and verdicts. The replay command displays those results and checks all nonempty reads against the expected text. The rendered single file has no runtime service dependencies.

~~~sh
npm ci --ignore-scripts
npm test
npm run build
node tools/benchmark.mjs
~~~

To independently generate a geometry fixture, point the first argument at the official slicer's bundled Snapmaker profile directory containing the machine, process and filament folders. The second argument must be a new output directory.

~~~sh
node tools/coupons.mjs "/path/to/profiles/Snapmaker" ./coupon-work lost
~~~

This produces the synthetic geometry, local copies of the required settings, `assembly.json`, `truth.json` and `args.json` for the chosen case. To generate all 33 cases, replace `lost` with `all`. The preparation script leaves the actual slicing to you. The [manifest](tools/cases.json) lists all names.

On macOS, set `ORCA_APP` to the installed application bundle, for example `"/Applications/Snapmaker Orca.app"`. Its profile directory is `"$ORCA_APP/Contents/Resources/profiles/Snapmaker"`. To slice just the locally generated `lost` example with the 2.4.2 CLI, run this from the same project directory. The command passes the argument array directly and writes the output to `coupon-work/lost/sliced/plate_1.gcode`. Only use argument files you generated and reviewed yourself. These fixtures are for software tests. No printer is needed.

~~~sh
ORCA_APP="/Applications/Snapmaker Orca.app"
python3 - "$ORCA_APP/Contents/MacOS/Snapmaker_Orca" <<'PY'
import json, pathlib, subprocess, sys
args = json.loads(pathlib.Path("coupon-work/lost/args.json").read_text())
subprocess.run([sys.argv[1], *args], check=True)
PY
~~~

After slicing the selected cases, run the following commands. The final path supplied to the benchmark is optional and must not already exist.

~~~sh
node tools/benchmark.mjs ./coupon-work source ./rerun.json
node tools/pack.mjs ./coupon-work/lost/sliced/plate_1.gcode ./lost.trace
~~~

The parser accepts commented model extrusions. It follows [the U1 coordinate-mode conventions](https://github.com/Snapmaker/u1-klipper/blob/ec74215dee209a47fcde0f5db42894fd1d4f2532/klippy/extras/gcode_move.py), including relative extrusion under G91. It does not implement custom macros, tool offsets, arbitrary units, non-planar paths, multiple QR codes in one crop or photometric calibration. Missing colours and approximated widths are flagged. A source digest may change with slicer timestamps or path ordering. Compare the documented outcomes and geometry when checking fresh outputs.
