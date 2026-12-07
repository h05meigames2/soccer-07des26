// Senja Derby — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes output/dossier.json with the vendored make.fun
// library, exactly as the kit asks. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// After writing the dossier it verifies its own work: it builds the
// dossier a second time from the copied files and refuses to finish
// quietly unless the two byte streams match, then prints a short
// inventory (every handed-in game file with its size, every screenshot
// with its size, and the dossier's sha256) so a local run shows at a
// glance what the grader will see.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own limits, so a local run fails the same way the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/** Every file under `dir`, relative paths in walk order. */
function listFiles(dir: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...listFiles(join(dir, entry.name), rel));
    else if (entry.isFile()) found.push(rel);
  }
  return found;
}

/** Print the hand-in inventory: game files, screenshots, dossier digest. */
function printInventory(): void {
  console.log('Senja Derby — hand-in inventory');
  for (const rel of listFiles(join(outDir, 'game'))) {
    const bytes = statSync(join(outDir, 'game', rel)).size;
    console.log(`  game/${rel}  ${bytes.toLocaleString('en-US')} bytes`);
  }
  for (const rel of listFiles(join(outDir, 'screenshots'))) {
    const bytes = statSync(join(outDir, 'screenshots', rel)).size;
    console.log(`  screenshots/${rel}  ${bytes.toLocaleString('en-US')} bytes`);
  }
  const dossier = readFileSync(join(outDir, 'dossier.json'));
  console.log(`  dossier.json  ${dossier.length.toLocaleString('en-US')} bytes  sha256 ${sha256Hex(dossier)}`);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

let dossierText: string;
try {
  // buildDossier returns a String object; coerce it so later comparisons
  // compare content, not object identity.
  dossierText = String(buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
writeFileSync(join(outDir, 'dossier.json'), dossierText);

// Verify: build the dossier again from the copied files and compare bytes.
const rebuilt = String(buildDossier(outDir, caps));
const written = readFileSync(join(outDir, 'dossier.json'), 'utf8');
if (rebuilt !== written) {
  console.error('main.ts: verification failed — the dossier on disk differs from a fresh buildDossier run.');
  process.exit(1);
}
console.log('main.ts: dossier verified — written bytes match a fresh buildDossier run.');
printInventory();
