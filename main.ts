// RUST ISLAND entry program for the make.fun grader.
// Copies the playable game and its four screenshots into the output
// folder, then builds the dossier with the vendored kit library.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`RUST ISLAND is missing ${name}/ next to main.ts`);
  cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyInto('game');
copyInto('screenshots');

try {
  const dossier = buildDossier(outDir, limits);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`RUST ISLAND dossier written: ${dossier.length} bytes`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier failed: ${error.message}`);
    process.exit(1);
  }
  throw error;
}
