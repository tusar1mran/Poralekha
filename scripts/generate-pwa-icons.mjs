// Generates the PWA icons into public/icons using sharp (already a Next.js dependency).
// Usage: node scripts/generate-pwa-icons.mjs
import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const BG = "#1d3557";
const PAGE = "#fffefb";
const ACCENT = "#e9c46a";

// Open-book glyph drawn on a 512x512 canvas, kept inside the central 60% (maskable safe zone).
const glyph = `
  <g transform="translate(256 262)">
    <path d="M0 -92 C-44 -118 -104 -122 -150 -104 L-150 82 C-104 66 -44 70 0 96 Z" fill="${PAGE}"/>
    <path d="M0 -92 C44 -118 104 -122 150 -104 L150 82 C104 66 44 70 0 96 Z" fill="${PAGE}" fill-opacity="0.88"/>
    <path d="M0 -92 L0 96" stroke="${BG}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-112 -62 C-84 -70 -48 -66 -24 -52 M-112 -22 C-84 -30 -48 -26 -24 -12 M-112 18 C-84 10 -48 14 -24 28" stroke="${BG}" stroke-opacity="0.45" stroke-width="8" stroke-linecap="round" fill="none"/>
    <circle cx="96" cy="-70" r="14" fill="${ACCENT}"/>
  </g>`;

const svg = (rounded) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="${BG}"/>
  ${glyph}
</svg>`;

const jobs = [
  { file: "icon-192.png", size: 192, rounded: true },
  { file: "icon-512.png", size: 512, rounded: true },
  { file: "maskable-512.png", size: 512, rounded: false },
  { file: "apple-touch-icon.png", size: 180, rounded: false },
];

await mkdir("public/icons", { recursive: true });
for (const job of jobs) {
  await sharp(Buffer.from(svg(job.rounded))).resize(job.size, job.size).png().toFile(`public/icons/${job.file}`);
  console.log("wrote public/icons/" + job.file);
}
