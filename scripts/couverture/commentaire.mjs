// Écrit en Markdown le résumé de couverture (Vitest) publié sur la PR.
// Usage : node scripts/couverture/commentaire.mjs <succes|echec>
import { existsSync, readFileSync } from "node:fs";

const MARQUEUR = "<!-- couverture-vitest -->";
const fichier = "coverage/coverage-summary.json";
const reussi = process.argv[2] === "succes";

const lignes = [MARQUEUR, "## Couverture des tests (Vitest)", ""];

if (!existsSync(fichier)) {
  lignes.push("Couverture non calculée : les tests ont échoué.");
} else {
  const total = JSON.parse(readFileSync(fichier, "utf8")).total;
  lignes.push("| Mesure | Couverture |", "| --- | ---: |");
  for (const [nom, libelle] of [
    ["lines", "Lignes"],
    ["statements", "Instructions"],
    ["functions", "Fonctions"],
    ["branches", "Branches"],
  ]) {
    lignes.push(`| ${libelle} | ${total[nom].pct.toFixed(2)} % |`);
  }
}

lignes.push(
  "",
  reussi
    ? "Seuil minimum respecté (défini dans `vitest.config.ts`)."
    : "**Échec** : tests en échec ou couverture sous le seuil minimum (`vitest.config.ts`).",
);

process.stdout.write(lignes.join("\n") + "\n");
