// The Lantern Keeper of Emberwick
// ================================
//
// Wren Halloway keeps the last lit lantern in Emberwick, a walled town whose
// five districts folded themselves into mazes the night the Dawn Gate shut.
// To relight the gate she must walk every district in order, gather the ember
// shards scattered through the hedges and vaults, take the brass gate-key
// from its warden, and reach the marked exit before her lantern oil runs out.
//
// The five districts, smallest to largest:
//   1. Emberwick Gate  — 21x15, a hedge maze watched by Warden Pell.
//   2. Brasswood       — 29x19, copper-barked lanes patrolled by Warden Sable.
//   3. Vesperine Vaults — 33x21, flooded stone vaults kept by Warden Ondine.
//   4. The Ashen Rows  — 35x21, cinder terraces guarded by Warden Cormac.
//   5. Crown of Cinders — 37x23, the burnt crown of the town, Warden Vesper
//      herself holding the brass gate-key beside the Dawn Gate.
//
// Every run is timed to the tenth of a second and step-counted, so a clean
// 412-step clear of Brasswood in 1:47.3 can be chased and beaten. A fog-of-war
// chart fills in as Wren walks: corridors she has seen stay inked on the
// parchment map, unseen passages stay blank, and the exit only appears on the
// chart once its lantern-light has actually been glimpsed. Ember shards bank
// bonus seconds, the brass gate-key opens the Dawn Gate in the final district,
// and each warden's patrol route is drawn on the chart once crossed.
//
// This entrypoint is the grader-facing half of the submission. The game itself
// lives in game/ as plain HTML, CSS and JavaScript with no build step; the
// screenshots in screenshots/ show each district mid-run. Running this file
// with Node copies both folders into the output directory and seals them into
// dossier.json under the competition caps, so what the judge opens is exactly
// what Wren walked.
//
// Run it directly:  node main.ts
// Output directory: MAKEFUN_OUTPUT_DIR, defaulting to /output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The caps this competition grades against. Text (the authored source the
// dossier carries) may run to 160 KiB; at most four screenshots of 256 KiB
// each; the game tree itself up to 993 entries and 48 MiB, with no single
// path longer than 1000 UTF-8 bytes.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

// Everything ships relative to this file, wherever the repo was checked out.
const here = dirname(fileURLToPath(import.meta.url));

// The grader hands us a fresh output directory through the environment; when
// running by hand we fall back to the platform default of /output.
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Create the output directory if it is missing, then clear whatever a previous
// run left inside it. Only the entries inside are removed — the directory
// itself may be a mount point owned by the grader, and removing it would fail
// with EACCES and take the whole run down with it.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

// Copy the playable game and its screenshots across verbatim. The dossier is
// built from this same directory, so the sealed copy and the loose copy the
// judge can open side by side can never drift apart.
for (const folder of ['game', 'screenshots']) {
  const source = join(here, folder);
  if (!existsSync(source)) {
    throw new Error(`missing ${folder}/ beside main.ts — the submission is incomplete`);
  }
  cpSync(source, join(outputDir, folder), { recursive: true });
}

// Seal the dossier. buildDossier refuses (rather than truncates) when the
// input breaks a cap, so a refusal here means the submission as it stands
// would not be accepted; report which limit was crossed and exit non-zero.
let dossier: Uint8Array;
try {
  dossier = buildDossier(outputDir, CAPS);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`dossier refused: ${error.message}`);
    if (error.limit !== null) {
      console.error(`limit crossed: ${error.limit}`);
    }
    process.exit(1);
  }
  throw error;
}

writeFileSync(join(outputDir, 'dossier.json'), dossier);

// A short receipt: where things landed and how big the sealed dossier is.
const gameFiles = readdirSync(join(outputDir, 'game'), { recursive: true }).length;
const shotCount = readdirSync(join(outputDir, 'screenshots')).length;
console.log(
  `Lantern Keeper dossier sealed: ${dossier.byteLength} bytes, ` +
    `${gameFiles} game entries, ${shotCount} screenshots -> ${outputDir}`,
);
