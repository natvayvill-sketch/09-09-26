// Lee's hand-drawn detailing: black crayon on transparent PNG, one folder per
// kind in public/images/detailing/<kind>/.
//
// To add or redraw a drawing, drop the PNG into its kind's folder. Before every
// build (and `npm run dev`), scripts/refresh-detailing.mjs makes a lighter .webp
// copy of any PNG whose copy is missing or older, and pages use the .webp.
// A kind with no drawings yet falls back to a plain CSS stand-in.
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const KINDS = ['dividers', 'scribbles', 'circles', 'tape', 'corners', 'ribbons', 'dropcap-frames', 'doodles'];

const PIECE = /^(?!\.)(.+)\.(png|webp)$/i;

/** Site paths of a kind's drawings, sorted by name, preferring .webp copies. */
export function listPieces(kind, root = 'public/images/detailing') {
  let files;
  try {
    files = readdirSync(join(root, kind));
  } catch {
    return [];
  }
  const byBase = new Map();
  for (const file of files) {
    const m = PIECE.exec(file);
    if (!m) continue;
    const [, base, ext] = m;
    if (!byBase.has(base) || ext.toLowerCase() === 'webp') byBase.set(base, file);
  }
  return [...byBase.keys()]
    .sort()
    .map((base) => `/images/detailing/${kind}/${byBase.get(base)}`);
}

/** The index-th variant, cycling; null when there are none. */
export function pickPiece(list, index) {
  return list.length ? list[index % list.length] : null;
}

/** A piece's path as a CSS url(), quoted and encoded so names with spaces or brackets still work. */
export function cssUrl(path) {
  return `url(${JSON.stringify(encodeURI(path))})`;
}

/**
 * File paths of drawings whose .webp copy is missing or older than the .png
 * (new or redrawn pieces), across every kind folder under root.
 */
export function stalePieces(root = 'public/images/detailing') {
  let kinds;
  try {
    kinds = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  const stale = [];
  for (const kind of kinds.sort()) {
    for (const file of readdirSync(join(root, kind)).sort()) {
      if (!/^(?!\.).+\.png$/i.test(file)) continue;
      const png = join(root, kind, file);
      const webp = png.replace(/\.png$/i, '.webp');
      if (!existsSync(webp) || statSync(webp).mtimeMs < statSync(png).mtimeMs) stale.push(png);
    }
  }
  return stale;
}
