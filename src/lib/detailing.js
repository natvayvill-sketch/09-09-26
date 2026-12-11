// Lee's hand-drawn detailing: black crayon on transparent PNG, one folder per
// kind in public/images/detailing/<kind>/.
//
// To add a drawing, drop a PNG into its kind's folder; it's picked up on the
// next build. Optionally run `node scripts/optimize-images.mjs <file>.png` to
// make a lighter .webp next to it, which is then used automatically.
// A kind with no drawings yet falls back to a plain CSS stand-in.
import { readdirSync } from 'node:fs';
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
