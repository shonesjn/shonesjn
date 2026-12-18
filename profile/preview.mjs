import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");
const PORT = Number(process.env.PORT || 4173);

function buildHtml(mode) {
  const isDark = mode === "dark";
  const pageBg = isDark ? "#0d1117" : "#ffffff";
  const textCol = isDark ? "#e6edf3" : "#1f2328";
  const borderCol = isDark ? "#30363d" : "#d0d7de";
  const card = (name, w) =>
    `<img src="/cards/${name}-${mode}.svg" alt="${name}" style="width:${w};height:auto;display:inline-block;vertical-align:top;">`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>shonesjn — GitHub Profile Preview (${mode})</title>
  <style>
    body { margin: 0; padding: 24px; background: ${pageBg}; color: ${textCol}; font-family: system-ui, sans-serif; }
    .bar { max-width: 896px; margin: 0 auto 16px; display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; border: 1px solid ${borderCol}; border-radius: 10px; }
    .bar a { color: ${textCol}; text-decoration: none; padding: 6px 12px; border: 1px solid ${borderCol}; border-radius: 6px; font-size: 14px; }
    .readme { max-width: 896px; margin: 0 auto; border: 1px solid ${borderCol}; border-radius: 12px; padding: 24px; display: flex; flex-direction: column; gap: 12px; }
    .row { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  </style>
</head>
<body>
  <div class="bar">
    <strong>GitHub README Preview — ${mode.toUpperCase()} MODE (896px)</strong>
    <div>
      <a href="/?mode=dark">Dark</a>
      <a href="/?mode=light">Light</a>
    </div>
  </div>
  <main class="readme">
    ${card("header", "100%")}
    ${card("about", "100%")}
    ${card("stack", "100%")}
    <div class="row">${card("stats", "49%")}${card("languages", "49%")}</div>
    ${card("streak", "100%")}
    ${card("projects-heading", "100%")}
    <div class="row">${card("project-0", "49%")}${card("project-1", "49%")}</div>
    <div class="row">${card("project-2", "49%")}${card("project-3", "49%")}</div>
    <div class="row">${card("link-0", "23.5%")}${card("link-1", "23.5%")}${card("link-2", "23.5%")}${card("link-3", "23.5%")}</div>
    ${card("footer", "100%")}
  </main>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname.startsWith("/cards/") && url.pathname.endsWith(".svg")) {
    const filePath = path.join(CARDS_DIR, path.basename(url.pathname));
    try {
      const svg = await fs.readFile(filePath, "utf8");
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8" });
      res.end(svg);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
    return;
  }

  const mode = url.searchParams.get("mode") === "light" ? "light" : "dark";
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(buildHtml(mode));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Profile README preview running at http://127.0.0.1:${PORT}/?mode=dark`);
});
