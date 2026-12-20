import {
  QRCodeReader,
  RGBLuminanceSource,
  HybridBinarizer,
  BinaryBitmap,
} from "@zxing/library";

// A second implementation operates on the exact same projected pixels as jsQR.
// The text is evidence only. It is never interpreted as a link or command.
export function readZXing(rgba, side) {
  const gray = new Uint8ClampedArray(side * side);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (rgba[i * 4] + 2 * rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 4;
  const lum = new RGBLuminanceSource(gray, side, side);
  for (const im of [lum, lum.invert()]) {
    try {
      const value = new QRCodeReader()
        .decode(new BinaryBitmap(new HybridBinarizer(im)))
        .getText();
      if (value) return value;
    } catch (err) {
      if (
        !["NotFoundException", "FormatException", "ChecksumException"].includes(
          err.getKind?.(),
        )
      )
        throw err;
    }
  }
  return null;
}
