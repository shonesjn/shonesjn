import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_PATH = path.resolve(__dirname, "..", "fonts", "JetBrainsMono-Regular.ttf");

let cachedFontBuffer = null;

async function loadBaseFont() {
  if (!cachedFontBuffer) {
    cachedFontBuffer = await fs.readFile(FONT_PATH);
  }
  return cachedFontBuffer;
}

export async function buildEmbeddedFontCss(text) {
  const baseFont = await loadBaseFont();
  const uniqueChars = [...new Set((text + " 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.-_:/()[]->•+#").split(""))].join("");
  const subset = await subsetFont(baseFont, uniqueChars, { targetFormat: "woff2" });
  const b64 = Buffer.from(subset).toString("base64");
  return `@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400 700;
  src: url(data:font/woff2;base64,${b64}) format('woff2');
}`;
}
