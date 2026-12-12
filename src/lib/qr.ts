import "server-only";
import QRCode from "qrcode";

export async function qrSvg(text: string, margin = 1) {
  return QRCode.toString(text, { type: "svg", errorCorrectionLevel: "M", margin });
}
