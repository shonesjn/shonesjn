import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

import { buildEmbeddedFontCss } from "./lib/font.mjs";
import { getIconPath } from "./lib/icons.mjs";
import { textToPixelBitmap } from "./lib/pixel-font.mjs";
import { buildSampleData, computeStreaks } from "./lib/sample-data.mjs";
import { getTheme } from "./lib/theme.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const AVATAR_PATH = path.join(__dirname, "avatar.jpg");

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

async function loadAvatarGrid() {
  const size = 40;
  let imgBuffer;
  try {
    imgBuffer = await fs.readFile(AVATAR_PATH);
  } catch {
    const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400">
      <rect width="400" height="400" fill="#ffffff"/>
      <circle cx="200" cy="145" r="74" fill="#2a1516"/>
      <path d="M72 390 C72 268 328 268 328 390 Z" fill="#2a1516"/>
      <circle cx="174" cy="138" r="9" fill="#ffffff"/>
      <circle cx="226" cy="138" r="9" fill="#ffffff"/>
      <path d="M174 176 Q200 198 226 176" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round"/>
    </svg>`;
    imgBuffer = await sharp(Buffer.from(fallbackSvg)).jpeg({ quality: 92 }).toBuffer();
    await fs.writeFile(AVATAR_PATH, imgBuffer);
  }

  const { data } = await sharp(imgBuffer)
    .resize(size, size, { fit: "cover", position: "attention" })
    .grayscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const grid = [];
  for (let r = 0; r < size; r++) {
    const row = [];
    for (let c = 0; c < size; c++) {
      const lum = data[r * size + c]; // 0 (black) .. 255 (white)
      // Plain light background (> 228) maps to shade 0 (empty square).
      const shade = lum > 228 ? 0 : Math.min(6, Math.max(1, Math.round(((255 - lum) / 255) * 6)));
      row.push(shade);
    }
    grid.push(row);
  }
  return grid;
}

function wrapSvg({ width, height, fontCss, extraCss, body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">
  <style>
    ${fontCss}
    text { font-family: 'JetBrains Mono', monospace; }
    @keyframes sqLoop {
      0%, 4% { opacity: 0.14; transform: scale(0.72); }
      16%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.14; transform: scale(0.72); }
    }
    @keyframes fadeLoop {
      0%, 5% { opacity: 0; }
      18%, 84% { opacity: 1; }
      94%, 100% { opacity: 0; }
    }
    @keyframes flipLoop {
      0%, 5% { opacity: 0; transform: scaleY(0.15); }
      18%, 84% { opacity: 1; transform: scaleY(1); }
      94%, 100% { opacity: 0; transform: scaleY(0.15); }
    }
    .sq { transform-box: fill-box; transform-origin: center; animation: sqLoop 12s ease-in-out infinite both; }
    .fade { animation: fadeLoop 12s ease-in-out infinite both; }
    .flip { transform-box: fill-box; transform-origin: center; animation: flipLoop 12s ease-in-out infinite both; }
    ${extraCss ?? ""}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  ${body}
</svg>`;
}

function cardFrame(width, height, theme, sampleBadge = false) {
  const badge = sampleBadge
    ? `<g transform="translate(${width - 118}, 14)">
        <rect width="102" height="22" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <text x="51" y="15" text-anchor="middle" font-size="10" fill="${theme.muted}">Sample data</text>
      </g>`
    : "";
  return `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="16" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>${badge}`;
}

async function renderHeader(config, avatarGrid, theme, isSample) {
  const width = 1280;
  const height = 420;
  const cells = [];

  // 40x40 portrait grid on the left
  const px0 = 36;
  const py0 = 30;
  const pStep = 9;
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const shade = avatarGrid[r][c];
      const color = theme.portrait[shade];
      const delay = ((r + c) * 0.018).toFixed(3);
      cells.push(
        `<rect class="sq" x="${px0 + c * pStep}" y="${py0 + r * pStep}" width="7" height="7" rx="1.8" fill="${color}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  // Pixel-font name on a background contribution graph on the right
  const { matrix, rows, cols } = textToPixelBitmap(config.headerName);
  const gridCols = Math.max(cols + 4, 46);
  const gridRows = 11;
  const gx0 = 432;
  const gy0 = 48;
  const gStep = 17;
  const colPad = Math.floor((gridCols - cols) / 2);
  const rowPad = 2;

  const nameCells = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const mr = r - rowPad;
      const mc = c - colPad;
      const isName = mr >= 0 && mr < rows && mc >= 0 && mc < cols && matrix[mr][mc] === 1;
      const bgLvl = ((r * 7 + c * 13) % 3); // subtle random graph background
      const color = isName ? theme.squares[4] : theme.squares[bgLvl === 0 ? 0 : 1];
      const delay = isName ? (0.35 + c * 0.04).toFixed(3) : (c * 0.015).toFixed(3);
      const cls = isName ? "sq name-sq" : "sq";
      nameCells.push(
        `<rect class="${cls}" x="${gx0 + c * gStep}" y="${gy0 + r * gStep}" width="13" height="13" rx="3" fill="${color}" style="animation-delay:${delay}s"/>`
      );
    }
  }

  const textStr = `${config.headerName} ${config.role} ${config.location} @${config.username} Sample data`;
  const fontCss = await buildEmbeddedFontCss(textStr);

  const body = `
    ${cardFrame(width, height, theme, isSample)}
    ${cells.join("")}
    ${nameCells.join("")}
    <g class="fade" style="animation-delay:0.55s">
      <text x="434" y="286" font-size="22" font-weight="700" fill="${theme.text}">${esc(config.role)}</text>
      <text x="434" y="326" font-size="16" fill="${theme.muted}">@${esc(config.username)}  •  ${esc(config.location)}</text>
    </g>
    <rect x="434" y="352" width="12" height="12" rx="3" fill="${theme.squares[0]}"/>
    <rect x="452" y="352" width="12" height="12" rx="3" fill="${theme.squares[1]}"/>
    <rect x="470" y="352" width="12" height="12" rx="3" fill="${theme.squares[2]}"/>
    <rect x="488" y="352" width="12" height="12" rx="3" fill="${theme.squares[3]}"/>
    <rect x="506" y="352" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>
  `;

  return wrapSvg({ width, height, fontCss, body });
}

async function renderAbout(config, theme) {
  const width = 1280;
  const height = 260;
  const commits = (config.about ?? []).slice(0, 4);
  const allText = commits.map((c) => `${shortHash(c.message)} ${c.message} ${c.date}`).join(" ") + " git log --graph (HEAD -> main) ABOUT";
  const fontCss = await buildEmbeddedFontCss(allText);

  const rows = commits.map((c, idx) => {
    const y = 94 + idx * 42;
    const delay = (0.2 + idx * 0.28).toFixed(2);
    const hash = shortHash(c.message);
    const headTag = idx === 0 ? `  (HEAD -> main)` : "";
    return `
      <g class="fade" style="animation-delay:${delay}s">
        <rect x="42" y="${y - 11}" width="14" height="14" rx="3.5" fill="${idx === 0 ? theme.squares[4] : theme.squares[3]}"/>
        <text x="74" y="${y}" font-size="14" fill="${theme.squares[3]}">${hash}</text>
        <text x="150" y="${y}" font-size="15" fill="${theme.text}">${esc(c.message)}<tspan fill="${theme.squares[4]}" font-weight="700">${esc(headTag)}</tspan></text>
        <text x="1238" y="${y}" text-anchor="end" font-size="13" fill="${theme.muted}">${esc(c.date)}</text>
      </g>
    `;
  });

  const body = `
    ${cardFrame(width, height, theme)}
    <text x="36" y="42" font-size="13" font-weight="700" fill="${theme.muted}">$ git log --graph --oneline</text>
    <line class="fade" x1="49" y1="84" x2="49" y2="${94 + Math.max(0, commits.length - 1) * 42}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-linecap="round" style="animation-delay:0.15s"/>
    ${rows.join("")}
  `;

  return wrapSvg({ width, height, fontCss, body });
}

async function renderStack(config, theme) {
  const width = 1280;
  const height = 270;
  const items = (config.stack ?? []).slice(0, 16);
  const fontCss = await buildEmbeddedFontCss("STACK " + items.join(" "));

  const tiles = items.map((name, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const x = 36 + col * 152;
    const y = 64 + row * 94;
    const delay = (0.1 + idx * 0.09).toFixed(2);
    const d = getIconPath(name);
    return `
      <g class="flip" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="138" height="80" rx="10" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
        <g transform="translate(${x + 57}, ${y + 16}) scale(1.0)">
          <path d="${d}" fill="${theme.squares[4]}"/>
        </g>
        <text x="${x + 69}" y="${y + 64}" text-anchor="middle" font-size="12" fill="${theme.text}">${esc(name)}</text>
      </g>
    `;
  });

  const body = `
    ${cardFrame(width, height, theme)}
    <text x="36" y="40" font-size="13" font-weight="700" fill="${theme.muted}">STACK  •  ${items.length} TOOLS</text>
    ${tiles.join("")}
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderStats(data, theme) {
  const width = 630;
  const height = 300;
  const entries = [
    ["COMMITS", data.stats.commits],
    ["PRS", data.stats.prs],
    ["ISSUES", data.stats.issues],
    ["STARS", data.stats.stars],
    ["REPOS", data.stats.repos]
  ];
  const fontCss = await buildEmbeddedFontCss("STATS Sample data " + entries.map(([k, v]) => `${k}${v}`).join(""));

  const maxBlocks = 10;
  const towers = entries.map(([label, value], colIdx) => {
    const cx = 78 + colIdx * 116;
    const blocks = value <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(value + 1) * 3.4)));
    const rects = [];
    for (let b = 0; b < blocks; b++) {
      const by = 224 - b * 16;
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 4));
      const delay = (0.15 + colIdx * 0.14 + b * 0.05).toFixed(2);
      rects.push(
        `<rect class="sq" x="${cx - 24}" y="${by}" width="48" height="12" rx="3" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
      );
    }
    const labelY = 224 - blocks * 16 - 6;
    return `
      ${rects.join("")}
      <text class="fade" x="${cx}" y="${labelY}" text-anchor="middle" font-size="14" font-weight="700" fill="${theme.text}" style="animation-delay:${(0.35 + colIdx * 0.14).toFixed(2)}s">${value}</text>
      <text x="${cx}" y="264" text-anchor="middle" font-size="12" fill="${theme.muted}">${label}</text>
    `;
  });

  const body = `
    ${cardFrame(width, height, theme, data.isSample)}
    <text x="32" y="36" font-size="13" font-weight="700" fill="${theme.muted}">STATS (LOG SCALE)</text>
    ${towers.join("")}
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderLanguages(data, theme) {
  const width = 630;
  const height = 300;
  const rawLangs = data.languages ?? [];
  const totalSize = rawLangs.reduce((s, l) => s + l.size, 0) || 1;
  const topLangs = rawLangs.slice(0, 5);
  const langPcts = topLangs.map((l, idx) => ({
    name: l.name,
    pct: Math.max(1, Math.round((l.size / totalSize) * 100)),
    color: theme.squares[4 - Math.min(4, idx)]
  }));
  // Normalize to exactly 100 squares
  let sum = langPcts.reduce((s, l) => s + l.pct, 0);
  if (langPcts.length > 0 && sum !== 100) {
    langPcts[0].pct = Math.max(1, langPcts[0].pct + (100 - sum));
  }

  const squareColors = [];
  for (const lang of langPcts) {
    for (let i = 0; i < lang.pct && squareColors.length < 100; i++) {
      squareColors.push(lang.color);
    }
  }
  while (squareColors.length < 100) squareColors.push(theme.squares[0]);

  const squares = squareColors.map((color, idx) => {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const delay = (0.08 + idx * 0.018).toFixed(3);
    return `<rect class="sq" x="${34 + c * 22}" y="${62 + r * 21}" width="17" height="17" rx="3.5" fill="${color}" style="animation-delay:${delay}s"/>`;
  });

  const legend = langPcts.map((l, idx) => {
    const y = 84 + idx * 38;
    return `
      <g class="fade" style="animation-delay:${(0.25 + idx * 0.12).toFixed(2)}s">
        <rect x="292" y="${y - 12}" width="14" height="14" rx="3.5" fill="${l.color}"/>
        <text x="316" y="${y}" font-size="15" font-weight="700" fill="${theme.text}">${esc(l.name)}</text>
        <text x="592" y="${y}" text-anchor="end" font-size="14" fill="${theme.muted}">${l.pct}%</text>
      </g>
    `;
  });

  const fontCss = await buildEmbeddedFontCss("LANGUAGES Sample data % " + langPcts.map((l) => `${l.name}${l.pct}`).join(""));
  const body = `
    ${cardFrame(width, height, theme, data.isSample)}
    <text x="32" y="36" font-size="13" font-weight="700" fill="${theme.muted}">LANGUAGES  •  1 SQUARE = 1%</text>
    ${squares.join("")}
    ${legend.join("")}
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderStreak(data, theme) {
  const width = 1280;
  const height = 270;
  const weeks = (data.calendar?.weeks ?? []).slice(-53);
  const streaks = computeStreaks(data.calendar);
  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  const cells = [];
  weeks.forEach((week, wIdx) => {
    (week.contributionDays ?? []).forEach((day, dIdx) => {
      const inLongest =
        streaks.longest.start &&
        day.date >= streaks.longest.start &&
        day.date <= streaks.longest.end;
      const lvl = levelMap[day.contributionLevel] ?? 0;
      const color = inLongest ? theme.squares[4] : theme.squares[lvl];
      const delay = inLongest
        ? (0.55 + (wIdx * 7 + dIdx) * 0.008).toFixed(3)
        : (0.05 + wIdx * 0.015).toFixed(3);
      cells.push(
        `<rect class="sq" x="${34 + wIdx * 16}" y="${66 + dIdx * 17}" width="12" height="12" rx="2.5" fill="${color}" style="animation-delay:${delay}s"/>`
      );
    });
  });

  const infoText = `STREAK Sample data Total ${streaks.total} Current ${streaks.current.count}d Longest ${streaks.longest.count}d ${streaks.longest.start} ${streaks.longest.end}`;
  const fontCss = await buildEmbeddedFontCss(infoText);

  const body = `
    ${cardFrame(width, height, theme, data.isSample)}
    <text x="34" y="38" font-size="13" font-weight="700" fill="${theme.muted}">CONTRIBUTION STREAK</text>
    ${cells.join("")}
    <g class="fade" style="animation-delay:0.4s">
      <text x="916" y="88" font-size="13" fill="${theme.muted}">TOTAL CONTRIBUTIONS</text>
      <text x="916" y="116" font-size="26" font-weight="700" fill="${theme.text}">${streaks.total}</text>

      <text x="916" y="154" font-size="13" fill="${theme.muted}">CURRENT STREAK</text>
      <text x="916" y="180" font-size="22" font-weight="700" fill="${theme.text}">${streaks.current.count} days</text>

      <text x="1100" y="154" font-size="13" fill="${theme.muted}">LONGEST STREAK</text>
      <text x="1100" y="180" font-size="22" font-weight="700" fill="${theme.squares[4]}">${streaks.longest.count} days</text>
      <text x="916" y="216" font-size="12" fill="${theme.muted}">${esc(streaks.longest.start)} → ${esc(streaks.longest.end)}</text>
    </g>
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderProjectsHeading(theme) {
  const width = 1280;
  const height = 68;
  const fontCss = await buildEmbeddedFontCss("FEATURED PROJECTS");
  const body = `
    ${cardFrame(width, height, theme)}
    <rect class="sq" x="34" y="25" width="16" height="16" rx="4" fill="${theme.squares[4]}"/>
    <text x="64" y="39" font-size="15" font-weight="700" fill="${theme.text}">FEATURED PROJECTS</text>
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderProject(proj, idx, theme) {
  const width = 630;
  const height = 195;
  const tags = (proj.tags ?? []).slice(0, 3);
  const allText = `${proj.name} ${proj.description} ${proj.language} ${tags.join(" ")}`;
  const fontCss = await buildEmbeddedFontCss(allText);

  const tagSvg = tags.map((tag, tIdx) => {
    const x = 160 + tIdx * 102;
    return `
      <rect x="${x}" y="142" width="92" height="26" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${x + 46}" y="159" text-anchor="middle" font-size="11" fill="${theme.muted}">${esc(tag)}</text>
    `;
  });

  const body = `
    ${cardFrame(width, height, theme)}
    <g class="fade" style="animation-delay:${(0.15 + idx * 0.12).toFixed(2)}s">
      <rect class="sq" x="28" y="30" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>
      <text x="52" y="42" font-size="18" font-weight="700" fill="${theme.text}">${esc(proj.name)}</text>
      <text x="28" y="82" font-size="13" fill="${theme.muted}">${esc(proj.description.slice(0, 64))}</text>
      <text x="28" y="104" font-size="13" fill="${theme.muted}">${esc(proj.description.slice(64, 128))}</text>
      <circle cx="35" cy="155" r="6" fill="${theme.squares[3]}"/>
      <text x="50" y="159" font-size="13" font-weight="700" fill="${theme.text}">${esc(proj.language)}</text>
      ${tagSvg.join("")}
    </g>
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderLink(link, idx, theme) {
  const width = 295;
  const height = 76;
  const fontCss = await buildEmbeddedFontCss(link.label);
  const d = getIconPath(link.icon || link.label);
  const body = `
    ${cardFrame(width, height, theme)}
    <g class="flip" style="animation-delay:${(0.15 + idx * 0.1).toFixed(2)}s">
      <g transform="translate(30, 26)">
        <path d="${d}" fill="${theme.squares[4]}"/>
      </g>
      <text x="72" y="44" font-size="16" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>
    </g>
  `;
  return wrapSvg({ width, height, fontCss, body });
}

async function renderFooter(theme) {
  const width = 1280;
  const height = 110;
  const fontCss = await buildEmbeddedFontCss("$ git push origin main Everything up-to-date");
  const barCount = 36;
  const bars = [];
  for (let i = 0; i < barCount; i++) {
    const shade = Math.min(4, 1 + Math.floor((i / barCount) * 4));
    const delay = (0.1 + i * 0.03).toFixed(2);
    bars.push(
      `<rect class="sq" x="${34 + i * 20}" y="62" width="14" height="14" rx="3" fill="${theme.squares[shade]}" style="animation-delay:${delay}s"/>`
    );
  }
  const body = `
    ${cardFrame(width, height, theme)}
    <text x="34" y="40" font-size="15" font-weight="700" fill="${theme.text}">$ git push origin main</text>
    ${bars.join("")}
    <text class="fade" x="1244" y="74" text-anchor="end" font-size="15" font-weight="700" fill="${theme.squares[4]}" style="animation-delay:1.1s">Everything up-to-date</text>
  `;
  return wrapSvg({ width, height, fontCss, body });
}

function validateSvg(name, svg) {
  if (!svg.includes("<svg") || !svg.includes("</svg>")) {
    throw new Error(`Invalid SVG structure in ${name}`);
  }
  if (svg.includes("<script")) {
    throw new Error(`Disallowed <script> tag in ${name}`);
  }
}

function pictureTag(cardName, alt, widthAttr) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${cardName}-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${cardName}-light.svg">
  <img alt="${esc(alt)}" src="profile/cards/${cardName}-light.svg" width="${widthAttr}">
</picture>`;
}

function buildReadme(config) {
  const projects = (config.projects ?? []).slice(0, 4);
  const links = (config.links ?? []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const left = `<a href="${esc(projects[i].url)}">${pictureTag(`project-${i}`, `${projects[i].name} project card`, "49%")}</a>`;
    const right = projects[i + 1]
      ? `<a href="${esc(projects[i + 1].url)}">${pictureTag(`project-${i + 1}`, `${projects[i + 1].name} project card`, "49%")}</a>`
      : "";
    projectRows.push(`<p align="center">\n${left}\n${right}\n</p>`);
  }

  const linkTags = links
    .map((l, i) => `<a href="${esc(l.url)}">${pictureTag(`link-${i}`, `${l.label} link`, "23%")}</a>`)
    .join("\n");

  return `<div align="center">

${pictureTag("header", `${config.headerName} GitHub profile header`, "100%")}

${pictureTag("about", "About me git log", "100%")}

${pictureTag("stack", "Tech stack", "100%")}

<p align="center">
${pictureTag("stats", "GitHub statistics", "49%")}
${pictureTag("languages", "Top languages", "49%")}
</p>

${pictureTag("streak", "Contribution streak", "100%")}

${pictureTag("projects-heading", "Featured projects", "100%")}

${projectRows.join("\n\n")}

<p align="center">
${linkTags}
</p>

${pictureTag("footer", "git push origin main — Everything up-to-date", "100%")}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  let data;
  try {
    const raw = JSON.parse(await fs.readFile(DATA_PATH, "utf8"));
    data = { ...raw, isSample: false };
  } catch {
    data = buildSampleData(config.username);
  }

  const avatarGrid = await loadAvatarGrid();
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const modes = ["light", "dark"];
  let renderedCount = 0;

  for (const mode of modes) {
    const theme = getTheme(mode, config.accentColor);
    const cardMap = {
      header: await renderHeader(config, avatarGrid, theme, data.isSample),
      about: await renderAbout(config, theme),
      stack: await renderStack(config, theme),
      stats: await renderStats(data, theme),
      languages: await renderLanguages(data, theme),
      streak: await renderStreak(data, theme),
      "projects-heading": await renderProjectsHeading(theme),
      footer: await renderFooter(theme)
    };

    const projects = (config.projects ?? []).slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      cardMap[`project-${i}`] = await renderProject(projects[i], i, theme);
    }

    const links = (config.links ?? []).slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      cardMap[`link-${i}`] = await renderLink(links[i], i, theme);
    }

    for (const [name, svg] of Object.entries(cardMap)) {
      const fileName = `${name}-${mode}.svg`;
      validateSvg(fileName, svg);
      await fs.writeFile(path.join(CARDS_DIR, fileName), svg, "utf8");
      renderedCount += 1;
    }
  }

  await fs.writeFile(path.join(ROOT_DIR, "README.md"), buildReadme(config), "utf8");
  console.log(`Rendered & validated ${renderedCount} SVG cards (${data.isSample ? "sample data" : "live GitHub data"}) and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
