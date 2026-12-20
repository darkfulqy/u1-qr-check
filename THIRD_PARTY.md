# Third-party work

The HTML build includes dependency notices in its **Notices** dialog. Individual distributions retain their respective terms. The project code does not alter the decoder implementations. esbuild bundles and minifies them.

| Component | Role | Notice source |
|---|---|---|
| [jsQR 1.4.0](https://github.com/cozmo/jsQR) | Primary reader and contrast sweep | Package LICENSE and project attribution |
| [ZXing JavaScript 0.21.3](https://github.com/zxing-js/library) | Second reader for the selected palette | Package LICENSE, including the bundled additional notices |
| [fflate 0.8.4](https://github.com/101arrowz/fflate) | Plate extraction and trace compression | Package LICENSE |
| [ts-custom-error 3.3.1](https://github.com/adriengibrat/ts-custom-error) | Error types in the second reader | Package LICENSE |
| [qrcode-generator 2.0.4](https://github.com/kazuhikoarase/qrcode-generator) | Test-coupon matrices, development only | MIT, copyright 2009 Kazuhiko Arase |
| [esbuild](https://github.com/evanw/esbuild), [Prettier](https://github.com/prettier/prettier) and [Playwright](https://github.com/microsoft/playwright) | Build, formatting and browser checks, development only | Their respective packages |

The experiments identify Snapmaker Orca 2.4.2 and its U1 profile to let others repeat the slicing. The application and profile files are separate upstream works. Neither is included in this source tree. The eight data fixtures are non-executable records of paths sliced from locally generated test geometries. Each retains the selected line numbers and palette from the corresponding slice.

QR Code is a registered trademark of DENSO WAVE INCORPORATED.
