// Builds the raster brand images from SVG.
//
//   node scripts/make-brand-images.mjs
//
// Writes:
//   brand/og-image.svg          link-preview card (source, 1200x630)
//   public/og-image.png         the same card as PNG (what og:image points at)
//   public/apple-touch-icon.png 180x180, the favicon mark on white
//
// Text is converted to outlines with the Outfit font in brand/fonts (SIL OFL,
// see brand/fonts/OFL.txt), so the PNG looks the same on any machine whether
// or not Outfit is installed. Dev-only: sharp and fontkitten are
// devDependencies, nothing here ships to the site.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { create } from 'fontkitten';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => join(root, p);

// ---------------------------------------------------------------- palette
const BG = '#0E4F5A';
const WHITE = '#FFFFFF';
const AMBER = '#F2A93B';
const CLOUD_TEAL = '#1A8C8A';

// ---------------------------------------------------------------- text -> paths
const font = create(readFileSync(at('brand/fonts/Outfit-ExtraBold.ttf')));
const UPM = font.unitsPerEm;

/** Width in px of `str` at `size` px (advance widths; Outfit has no kerning pairs that matter here). */
const measure = (str, size) =>
  [...str].reduce((w, ch) => w + font.glyphForCodePoint(ch.codePointAt(0)).advanceWidth, 0) * (size / UPM);

/** One <path> for `str`, baseline at (x, y), `size` px. Font units are y-up, so flip. */
const textPath = (str, size, x, y, fill) => {
  const s = size / UPM;
  let pen = 0;
  const parts = [];
  for (const ch of str) {
    const g = font.glyphForCodePoint(ch.codePointAt(0));
    const d = g.path.toSVG();
    if (d) parts.push(`<path transform="translate(${pen} 0)" d="${d}"/>`);
    pen += g.advanceWidth;
  }
  return `<g fill="${fill}" transform="translate(${x} ${y}) scale(${s} ${-s})">${parts.join('')}</g>`;
};

// ---------------------------------------------------------------- the mark
// Light "Safe cloud" (white cloud, teal child, amber sun), 64x64 artboard.
const lightMark = `
  <path d="M17 48 A11 11 0 0 1 16 26 A15 15 0 0 1 44 22 A12 12 0 0 1 47 48Z" fill="${WHITE}"/>
  <circle cx="32" cy="29" r="4.5" fill="${CLOUD_TEAL}"/>
  <path d="M25 33 L32 38 L39 33" stroke="${CLOUD_TEAL}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 36 V44" stroke="${CLOUD_TEAL}" stroke-width="3.5" stroke-linecap="round"/>
  <circle cx="50" cy="16" r="5" fill="${AMBER}"/>`;

// ---------------------------------------------------------------- og-image
const W = 1200;
const H = 630;
const M = 60; // minimum margin on every side

// Logo row: mark at 220px, wordmark beside it, vertically centred on the mark.
const MARK = 220;
const markX = M - 8; // the cloud's own artboard padding keeps the art >= 60px in
const markY = M - 30;
const wordSize = 64;
const wordX = markX + MARK + 12;
const wordBaseline1 = markY + MARK / 2 - 6;
const wordBaseline2 = wordBaseline1 + wordSize * 1.05;

// Headline: two lines, sized to fit the width inside the margins.
const line1 = 'Every child deserves';
const line2 = 'clean air';
const maxW = W - 2 * M;
const headSize = Math.min(108, Math.floor((maxW / measure(line1, 100)) * 100));
const headBaseline2 = H - M - Math.round(headSize * 0.12); // descender room
const headBaseline1 = headBaseline2 - Math.round(headSize * 1.02);

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <title>Clear Air Childcare: Every child deserves clean air</title>
  <rect width="${W}" height="${H}" fill="${BG}"/>
  <svg x="${markX}" y="${markY}" width="${MARK}" height="${MARK}" viewBox="0 0 64 64">${lightMark}</svg>
  ${textPath('Clear Air', wordSize, wordX, wordBaseline1, WHITE)}
  ${textPath('Childcare', wordSize, wordX, wordBaseline2, WHITE)}
  ${textPath(line1, headSize, M, headBaseline1, WHITE)}
  ${textPath(line2, headSize, M, headBaseline2, AMBER)}
</svg>
`;

writeFileSync(at('brand/og-image.svg'), og);
await sharp(Buffer.from(og)).png({ compressionLevel: 9 }).toFile(at('public/og-image.png'));

// ---------------------------------------------------------------- apple-touch-icon
// The favicon mark, 140px on a 180px white square (iOS shows no transparency).
const favicon = readFileSync(at('public/favicon.svg'), 'utf8');
const mark = await sharp(Buffer.from(favicon), { density: 600 }).resize(140, 140).png().toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 3, background: WHITE } })
  .composite([{ input: mark, left: 20, top: 20 }])
  .png({ compressionLevel: 9 })
  .toFile(at('public/apple-touch-icon.png'));

console.log(
  `og-image: headline ${headSize}px, line widths ${Math.round(measure(line1, headSize))} / ${Math.round(measure(line2, headSize))}px (max ${maxW})`,
);
console.log('wrote brand/og-image.svg, public/og-image.png, public/apple-touch-icon.png');
