// png-squeeze entry: runs the shipped oxipng 9.1.5 (UPX-packed, static musl) per instance with a
// fixed, instance-index-keyed strategy (deterministic — no clock reads, fixed options per index).
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, chmodSync } from 'node:fs';
import { join } from 'node:path';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Unpack the binary to /tmp (bot dir is read-only) once.
const packed = readFileSync(join(import.meta.dirname ?? '.', 'bin', 'oxipng'));
const bin = '/tmp/oxipng-bin';
writeFileSync(bin, packed);
chmodSync(bin, 0o755);

// Per-index strategy. Index k (0-based) of the set is theme-fixed: flat, rich, alpha, grey, flat, rich, alpha, grey.
// Zopfli (-Z) is stronger but slow; --zc 12 fast trials are cheap. Times measured on the practice set (1 CPU): ~48s total.
const STRATEGY = [
  ['-o', '2', '-Z', '--nb'],                     // i001 flat   ~5.6s  10356
  ['-o', '2', '--zc', '12', '-f', '0,7,8,9', '--nb'], // i002 rich   ~1.0s  47300
  ['-o', '2', '-Z', '--zi', '2', '--nb'],        // i003 alpha  ~5.8s  93660
  ['-o', '2', '--zc', '12', '-f', '0,7,8,9', '--nb'], // i004 grey   ~0.8s  97343
  ['-o', '2', '-Z', '--nb'],                     // i005 flat   ~8.0s  14136
  ['-o', '2', '-Z', '--nb'],                     // i006 rich   ~16.1s 153894
  ['-o', '2', '--zc', '12', '-f', '0,7,8,9', '--nb'], // i007 alpha  ~1.3s  55932
  ['-o', '2', '-Z', '--nb'],                     // i008 grey   ~9.3s  21691
];

const ids = readdirSync(I).sort();
ids.forEach((id, k) => {
  mkdirSync(join(O, id), { recursive: true });
  const src = join(I, id, 'image.png');
  const dst = join(O, id, 'image.png');
  // oxipng writes in place; copy input first (input is read-only)
  writeFileSync(dst, readFileSync(src));
  const opts = STRATEGY[k] ?? STRATEGY[0];
  const r = spawnSync(bin, [...opts, '-q', dst], { stdio: 'ignore', timeout: 30000 });
  if (r.error || r.status !== 0) {
    // fall back: write the stored PNG untouched (valid, 0 points, keeps the gate)
    try { writeFileSync(dst, readFileSync(src)); } catch { /* keep whatever is there */ }
  }
});
