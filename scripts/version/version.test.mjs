// Tests du calcul de version. Lancer avec : node --test scripts/version/version.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  ajouterAuJournal,
  analyserCommit,
  ancreGitHub,
  compterChangements,
  etat,
  extraireNotes,
  monteeDesCommits,
  monterVersion,
  preparer,
  redigerReleases,
  redigerSection,
  remplacerVersionCargo,
  remplacerVersionJson,
  remplacerVersionVerrouCargo,
  resumeDeVersion,
  texteDeRelease,
  verifierVersions,
} from "./version.mjs";

test("lit un message de commit en français", () => {
  const c = analyserCommit("ajout(minuteur): ajouter un minuteur pomodoro (#12)", "abc");
  assert.deepEqual(c, {
    type: "ajout",
    zone: "minuteur",
    description: "ajouter un minuteur pomodoro",
    pr: "12",
    cassant: false,
    noteCassante: null,
    sha: "abc",
  });
  assert.equal(analyserCommit("feat: add things"), null);
  assert.equal(analyserCommit("Merge pull request #3 from x"), null);
});

test("repère les changements cassants (! ou note dans le corps)", () => {
  assert.equal(analyserCommit("ajout(reglages)!: changer le format").cassant, true);
  const c = analyserCommit(
    "refonte: changer la config\n\nCHANGEMENT CASSANT : l'ancien fichier doit être migré.",
  );
  assert.equal(c.cassant, true);
  assert.equal(c.noteCassante, "l'ancien fichier doit être migré.");
});

test("choisit la montée de version la plus forte", () => {
  const commits = (...messages) => messages.map((m) => analyserCommit(m));
  assert.equal(monteeDesCommits(commits("doc: expliquer", "ci: lancer")), "aucune");
  assert.equal(monteeDesCommits(commits("doc: a", "correction: b")), "corrective");
  assert.equal(monteeDesCommits(commits("perf: a", "annulation: b")), "corrective");
  assert.equal(monteeDesCommits(commits("correction: a", "ajout: b")), "mineure");
  assert.equal(monteeDesCommits(commits("ajout: a", "refonte!: b")), "majeure");
});

test("applique SemVer, avec une règle douce avant la 1.0.0", () => {
  assert.equal(monterVersion("0.1.0", "corrective"), "0.1.1");
  assert.equal(monterVersion("0.1.3", "mineure"), "0.2.0");
  assert.equal(monterVersion("0.4.2", "majeure"), "0.5.0");
  assert.equal(monterVersion("1.2.3", "majeure"), "2.0.0");
  assert.equal(monterVersion("1.2.3", "aucune"), "1.2.3");
  assert.throws(() => monterVersion("1.2", "mineure"));
});

test("rédige une section de journal en français, rangée par rubrique", () => {
  const commits = [
    analyserCommit("correction(lanceur): corriger le chemin (#7)", "1111111aaaa"),
    analyserCommit("ajout(minuteur): ajouter un minuteur (#5)", "2222222bbbb"),
    analyserCommit("doc: expliquer l'installation", "3333333cccc"),
    analyserCommit("ajout: ajouter les tuiles", "4444444dddd"),
  ];
  const section = redigerSection({
    version: "0.2.0",
    precedente: "0.1.0",
    date: "2026-11-26",
    commits,
    depot: "https://github.com/moi/depot",
  });
  assert.equal(
    section,
    [
      "## [0.2.0](https://github.com/moi/depot/compare/v0.1.0...v0.2.0) - 2026-11-26",
      "",
      "### Nouveautés",
      "",
      "- **minuteur :** ajouter un minuteur ([#5](https://github.com/moi/depot/pull/5))",
      "- ajouter les tuiles ([4444444](https://github.com/moi/depot/commit/4444444dddd))",
      "",
      "### Corrections",
      "",
      "- **lanceur :** corriger le chemin ([#7](https://github.com/moi/depot/pull/7))",
      "",
    ].join("\n"),
  );
});

test("ajoute les sections en tête du journal et les relit", () => {
  let journal = ajouterAuJournal("", "## [0.1.0] - 2026-01-01\n\n### Nouveautés\n\n- a\n");
  journal = ajouterAuJournal(journal, "## [0.2.0](lien) - 2026-02-01\n\n### Corrections\n\n- b\n");
  assert.ok(journal.startsWith("# Journal des modifications"));
  assert.ok(journal.indexOf("## [0.2.0]") < journal.indexOf("## [0.1.0]"));
  assert.equal(extraireNotes(journal, "0.2.0"), "### Corrections\n\n- b");
  assert.equal(extraireNotes(journal, "0.1.0"), "### Nouveautés\n\n- a");
  assert.equal(extraireNotes(journal, "0.1.1"), null);
  assert.equal(extraireNotes(journal, "0.1"), null);
});

test("calcule l'ancre GitHub d'un titre de version", () => {
  assert.equal(
    ancreGitHub("[0.6.0](https://x/compare/v0.5.0...v0.6.0) - 2026-12-01"),
    "060---2026-12-01",
  );
  assert.equal(ancreGitHub("[0.1.0] - 2026-01-01"), "010---2026-01-01");
});

const JOURNAL_EXEMPLE = [
  "# Journal des modifications",
  "",
  "## [0.3.0](https://github.com/moi/depot/compare/v0.2.0...v0.3.0) - 2026-03-01",
  "",
  "### ⚠ Changements cassants",
  "",
  "- **reglages :** l'ancien fichier doit être migré ([abc1234](https://x/commit/abc1234))",
  "",
  "### Nouveautés",
  "",
  "- **minuteur :** ajouter un minuteur ([#12](https://github.com/moi/depot/pull/12))",
  "- b (#13)",
  "",
  "### Corrections",
  "",
  "- c (abc1234)",
  "- d",
  "",
  "## [0.2.0] - 2026-02-01",
  "",
  "Aucun changement visible : version de maintenance.",
  "",
].join("\n");

test("résume une version en 5 lignes au plus, sans zone ni lien", () => {
  assert.deepEqual(resumeDeVersion(extraireNotes(JOURNAL_EXEMPLE, "0.3.0")), [
    "- ⚠ L'ancien fichier doit être migré",
    "- Ajouter un minuteur",
    "- B",
    "- C",
    "- D",
  ]);
  assert.deepEqual(resumeDeVersion("### Nouveautés\n\n- a\n- b\n- c\n- d\n- e\n- f\n- g"), [
    "- A",
    "- B",
    "- C",
    "- D",
    "- Et 3 autres changements.",
  ]);
  assert.deepEqual(resumeDeVersion("### Nouveautés\n\n- a\n- b"), ["- A", "- B"]);
  assert.deepEqual(resumeDeVersion("Aucun changement visible."), [
    "- Version de maintenance, sans changement visible.",
  ]);
  assert.deepEqual(compterChangements(extraireNotes(JOURNAL_EXEMPLE, "0.3.0")), [
    "1 changement cassant",
    "2 nouveautés",
    "2 corrections",
  ]);
});

test("rédige un texte de Release (5 lignes d'explication au plus) qui renvoie vers RELEASES.md", () => {
  const texte = texteDeRelease(JOURNAL_EXEMPLE, "0.3.0", "https://github.com/moi/depot");
  assert.equal(texte.split("\n").filter((l) => l.startsWith("- ")).length, 5);
  assert.match(texte, /^- ⚠ L'ancien fichier/);
  assert.ok(texte.includes("(https://github.com/moi/depot/blob/main/RELEASES.md)"));
  assert.ok(
    texte.includes("(https://github.com/moi/depot/blob/main/CHANGELOG.md#030---2026-03-01)"),
  );
  assert.ok(!/\.exe|\.msi|\.deb|AppImage/.test(texte), "pas de liste de fichiers");
  assert.match(texteDeRelease(JOURNAL_EXEMPLE, "0.2.0"), /^- Version de maintenance/);
  assert.equal(texteDeRelease(JOURNAL_EXEMPLE, "0.4.0"), null);
});

test("rédige RELEASES.md : résumé de la dernière version puis tableau", () => {
  const depot = "https://github.com/moi/depot";
  const texte = redigerReleases(JOURNAL_EXEMPLE, { depot, produit: "Mon Deck" });
  const resume = texte.slice(texte.indexOf("## Dernière version"), texte.indexOf("## Toutes"));
  assert.ok(
    resume
      .trim()
      .split("\n")
      .filter((l) => l.startsWith("- ")).length <= 5,
  );
  assert.match(resume, /\[0\.3\.0\]\(https:\/\/github\.com\/moi\/depot\/releases\/tag\/v0\.3\.0\)/);
  assert.match(resume, /1 mars 2026/);

  const lignes = texte.split("\n").filter((l) => /^\| \[\d/.test(l));
  assert.equal(lignes.length, 2);
  assert.ok(lignes[0].startsWith("| [0.3.0]"), "la plus récente en premier");
  assert.match(lignes[0], /\[2 nouveautés\]\(CHANGELOG\.md#030---2026-03-01\)/);
  assert.match(lignes[0], /<details><summary>Télécharger<\/summary>/);
  assert.ok(lignes[0].includes(`${depot}/releases/download/v0.3.0/Mon.Deck_0.3.0_x64-setup.exe`));
  assert.match(lignes[1], /\[maintenance\]/);

  // Les fichiers déjà écrits pour une version sont gardés tels quels.
  const ancien = texte.replace(
    /(\| \[0\.2\.0\].*)<details>.*<\/details>/,
    "$1<details><summary>Télécharger</summary>seulement Windows</details>",
  );
  const relu = redigerReleases(JOURNAL_EXEMPLE, { depot, produit: "Mon Deck", existant: ancien });
  assert.equal(relu, ancien);
});

test("change la version sans toucher à la mise en forme", () => {
  const conf = '{\n  "productName": "X",\n  "version": "0.1.0",\n  "targets": ["nsis", "msi"]\n}\n';
  assert.equal(
    remplacerVersionJson(conf, "0.2.0"),
    '{\n  "productName": "X",\n  "version": "0.2.0",\n  "targets": ["nsis", "msi"]\n}\n',
  );
  const cargo =
    '[package]\nname = "app"\nversion = "0.1.0"\n\n[dependencies]\nserde = { version = "1" }\n';
  assert.equal(
    remplacerVersionCargo(cargo, "0.2.0"),
    '[package]\nname = "app"\nversion = "0.2.0"\n\n[dependencies]\nserde = { version = "1" }\n',
  );
  const verrou =
    '[[package]]\nname = "apparent"\nversion = "9.9.9"\n\n[[package]]\nname = "app"\nversion = "0.1.0"\n';
  assert.equal(
    remplacerVersionVerrouCargo(verrou, "app", "0.2.0"),
    '[[package]]\nname = "apparent"\nversion = "9.9.9"\n\n[[package]]\nname = "app"\nversion = "0.2.0"\n',
  );
});

// ---------------------------------------------------------------------------
// Scénario complet dans un vrai dépôt Git temporaire

function creerDepot() {
  const racine = mkdtempSync(join(tmpdir(), "version-"));
  const git = (...args) => execFileSync("git", args, { cwd: racine, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.hooksPath", "/dev/null");
  mkdirSync(join(racine, "src-tauri"));
  const fichiers = {
    "package.json": '{\n  "name": "app",\n  "version": "0.1.0"\n}\n',
    "package-lock.json":
      '{\n  "name": "app",\n  "version": "0.1.0",\n  "packages": {\n    "": {\n      "version": "0.1.0"\n    }\n  }\n}\n',
    "src-tauri/Cargo.toml": '[package]\nname = "app"\nversion = "0.1.0"\n',
    "src-tauri/Cargo.lock": 'version = 4\n\n[[package]]\nname = "app"\nversion = "0.1.0"\n',
    "src-tauri/tauri.conf.json": '{\n  "productName": "App",\n  "version": "0.1.0"\n}\n',
  };
  for (const [chemin, contenu] of Object.entries(fichiers))
    writeFileSync(join(racine, chemin), contenu);
  const commit = (message) => {
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "-m", message);
  };
  return { racine, git, commit };
}

test("prépare la première version, la publie, puis calcule la suivante", (t) => {
  const { racine, git, commit } = creerDepot();
  t.after(() => rmSync(racine, { recursive: true, force: true }));

  commit("ajout(tauri): initialiser l'application (#33)");
  assert.equal(etat(racine).action, "preparer");

  // Première version : on garde 0.1.0, déjà écrite dans les fichiers.
  const r1 = preparer(racine);
  assert.equal(r1.version, "0.1.0");
  assert.match(readFileSync(join(racine, "CHANGELOG.md"), "utf8"), /## \[0\.1\.0\]/);
  commit("maintenance: publier la version 0.1.0 (#40)");

  // Après fusion de la PR de version : il faut publier.
  const r2 = etat(racine);
  assert.equal(r2.action, "publier");
  assert.equal(r2.version, "0.1.0");
  assert.match(r2.notes, /initialiser l'application/);
  assert.match(r2.release, /CHANGELOG\.md#010---/);
  assert.match(
    readFileSync(join(racine, "RELEASES.md"), "utf8"),
    /^\| \[?0\.1\.0\]?(?:\([^)]*\))?<br>/m,
  );
  git("tag", "v0.1.0");
  assert.equal(etat(racine).action, "rien");

  // Des commits sans effet visible ne déclenchent rien.
  commit("doc: expliquer l'installation");
  assert.equal(etat(racine).action, "rien");

  // Une correction donne 0.1.1, un ajout 0.2.0.
  commit("correction(lanceur): corriger le chemin");
  assert.equal(etat(racine).version, "0.1.1");
  commit("ajout(minuteur): ajouter un minuteur");
  const r3 = preparer(racine);
  assert.equal(r3.version, "0.2.0");
  assert.doesNotMatch(r3.section, /expliquer l'installation/);
  assert.deepEqual(
    verifierVersions(racine).versions.map((v) => v.version),
    ["0.2.0", "0.2.0", "0.2.0", "0.2.0", "0.2.0"],
  );
  const journal = readFileSync(join(racine, "CHANGELOG.md"), "utf8");
  assert.ok(journal.indexOf("## [0.2.0]") < journal.indexOf("## [0.1.0]"));

  // On peut forcer la 1.0.0, mais pas revenir en arrière.
  assert.equal(etat(racine, { forcer: "1.0.0" }).version, "1.0.0");
  assert.throws(() => etat(racine, { forcer: "0.0.9" }), /plus grande/);
});

test("ne fait rien tant que l'application n'existe pas", (t) => {
  const racine = mkdtempSync(join(tmpdir(), "version-vide-"));
  t.after(() => rmSync(racine, { recursive: true, force: true }));
  assert.equal(etat(racine).action, "rien");
  assert.deepEqual(verifierVersions(racine), { versions: [], ok: true });
});

test("signale des versions différentes", (t) => {
  const { racine } = creerDepot();
  t.after(() => rmSync(racine, { recursive: true, force: true }));
  writeFileSync(
    join(racine, "src-tauri/Cargo.toml"),
    '[package]\nname = "app"\nversion = "0.3.0"\n',
  );
  assert.equal(verifierVersions(racine).ok, false);
});
