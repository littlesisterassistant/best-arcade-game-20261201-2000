// NOVA HARVEST — make.fun hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts. Node standard library only.
//
// The output directory is a root-owned mount under the grader (uid 65534),
// so the program deletes only the CONTENTS of the output directory, never
// the directory itself. Deterministic: two runs write byte-identical trees.

import { buildDossier } from "./vendor/makefun-game.ts";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const repoRoot = dirname(fileURLToPath(import.meta.url));

// Make sure the directory exists, then empty only its contents.
mkdirSync(outputDir, { recursive: true });
for (const entry of readdirSync(outputDir)) {
  rmSync(join(outputDir, entry), { recursive: true, force: true });
}

// Hand in the game and its screenshots, preserving relative paths.
for (const dir of ["game", "screenshots"]) {
  const src = join(repoRoot, dir);
  if (existsSync(src)) {
    cpSync(src, join(outputDir, dir), { recursive: true });
  }
}

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

if (typeof dossier === "string" || dossier instanceof Uint8Array) {
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}
