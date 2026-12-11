// Runs before every build and `npm run dev`: makes fresh .webp copies of any
// hand-drawn detailing PNG that is new or was redrawn since its copy was made.
import { execFileSync } from 'node:child_process';
import { stalePieces } from '../src/lib/detailing.js';

const stale = stalePieces();
if (stale.length > 0) {
  execFileSync(process.execPath, ['scripts/optimize-images.mjs', ...stale], { stdio: 'inherit' });
}
