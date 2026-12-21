// TRIMWEIGHT entry program: hand the static game, its screenshots and the
// dossier to the grader output directory, byte for byte as they sit in the repo.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// The gate rebuilds this dossier from game/ and screenshots/ and compares it
// byte for byte, so the copy must stay verbatim and the caps must match the
// competition's published limits exactly.
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(repoRoot, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
const dossier = buildDossier(repoRoot, dossierCaps);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`trimweight: game + screenshots copied, dossier ${dossier.byteLength} bytes`);
