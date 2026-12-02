#!/usr/bin/env node
// Calcul automatique des versions (SemVer) à partir des messages de commit en français.
// Voir CONTRIBUTING.md, section « Versions ».
//
// Commandes :
//   node scripts/version/version.mjs etat [--forcer X.Y.Z]
//       Dit ce qu'il faut faire : « publier » (la version du dépôt n'a pas encore
//       d'étiquette), « preparer » (des commits attendent une nouvelle version) ou « rien ».
//   node scripts/version/version.mjs preparer [--forcer X.Y.Z]
//       Écrit la nouvelle version dans tous les fichiers, complète CHANGELOG.md et
//       réécrit RELEASES.md.
//   node scripts/version/version.mjs notes X.Y.Z
//       Affiche les notes de la version X.Y.Z, tirées de CHANGELOG.md.
//   node scripts/version/version.mjs release X.Y.Z
//       Affiche le texte court de la Release GitHub : un résumé (5 lignes au plus) et un
//       lien vers RELEASES.md.
//   node scripts/version/version.mjs releases
//       Réécrit RELEASES.md (résumé de la dernière version et tableau de toutes les
//       versions) à partir de CHANGELOG.md.
//   node scripts/version/version.mjs verifier
//       Vérifie que tous les fichiers portent le même numéro de version.
//
// Aucune dépendance : seulement Node.js (20 ou plus) et Git.

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// ---------------------------------------------------------------------------
// Règles de version

/** Rang des montées de version : plus le nombre est grand, plus la montée est forte. */
const RANG = { aucune: 0, corrective: 1, mineure: 2, majeure: 3 };

/** Montée de version provoquée par chaque type de commit. Les autres types n'en provoquent pas. */
const MONTEE_PAR_TYPE = {
  ajout: "mineure",
  correction: "corrective",
  perf: "corrective",
  annulation: "corrective",
};

/** Rubriques du journal des modifications, dans l'ordre d'affichage. */
const RUBRIQUES = [
  { type: "ajout", titre: "Nouveautés" },
  { type: "correction", titre: "Corrections" },
  { type: "perf", titre: "Performances" },
  { type: "annulation", titre: "Annulations" },
];

const TYPES = "ajout|correction|doc|style|refonte|perf|test|build|ci|maintenance|annulation";
const ENTETE = new RegExp(`^(${TYPES})(?:\\(([a-z0-9][a-z0-9-]*)\\))?(!)?: (.+)$`);
const NOTE_CASSANTE = /^(?:CHANGEMENT CASSANT|BREAKING[ -]CHANGE)\s*:\s*(.+)$/m;
const NUMERO_PR = /\s*\(#(\d+)\)$/;

const ENTETE_JOURNAL = `# Journal des modifications

Toutes les évolutions notables d'Augmented PC Deck sont listées ici, de la plus récente
à la plus ancienne. Ce fichier est écrit automatiquement à partir des messages de commit
(voir \`CONTRIBUTING.md\`) : ne pas le modifier à la main, sauf pour corriger une coquille.
`;

/**
 * Lit un message de commit. Seule la première ligne compte pour le type ; le corps
 * sert uniquement à repérer un changement cassant.
 * @returns {{type: string, zone: string|null, description: string, pr: string|null,
 *   cassant: boolean, noteCassante: string|null, sha: string}|null}
 */
export function analyserCommit(message, sha = "") {
  const [entete = "", ...reste] = message.trim().split(/\r?\n/);
  const trouve = ENTETE.exec(entete.trim());
  if (!trouve) return null;
  const [, type, zone = null, point, texte] = trouve;
  const pr = NUMERO_PR.exec(texte);
  const corps = reste.join("\n");
  const note = NOTE_CASSANTE.exec(corps);
  return {
    type,
    zone,
    description: texte.replace(NUMERO_PR, ""),
    pr: pr ? pr[1] : null,
    cassant: Boolean(point) || Boolean(note),
    noteCassante: note ? note[1].trim() : null,
    sha,
  };
}

/** Montée de version d'un commit déjà analysé. */
export function monteeDuCommit(commit) {
  if (commit.cassant) return "majeure";
  return MONTEE_PAR_TYPE[commit.type] ?? "aucune";
}

/** Montée de version la plus forte parmi une liste de commits. */
export function monteeDesCommits(commits) {
  let montee = "aucune";
  for (const commit of commits) {
    const m = monteeDuCommit(commit);
    if (RANG[m] > RANG[montee]) montee = m;
  }
  return montee;
}

export function lireVersion(texte) {
  const trouve = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(texte).trim());
  if (!trouve) throw new Error(`Numéro de version invalide : « ${texte} » (attendu : X.Y.Z)`);
  return trouve.slice(1).map(Number);
}

/**
 * Applique une montée de version. Avant la 1.0.0, un changement cassant ne fait monter
 * que la version mineure (pratique courante en SemVer pour les versions 0.x).
 */
export function monterVersion(version, montee) {
  const [majeur, mineur, correctif] = lireVersion(version);
  const effective = montee === "majeure" && majeur === 0 ? "mineure" : montee;
  switch (effective) {
    case "majeure":
      return `${majeur + 1}.0.0`;
    case "mineure":
      return `${majeur}.${mineur + 1}.0`;
    case "corrective":
      return `${majeur}.${mineur}.${correctif + 1}`;
    default:
      return version;
  }
}

export function comparerVersions(a, b) {
  const va = lireVersion(a);
  const vb = lireVersion(b);
  for (let i = 0; i < 3; i++) if (va[i] !== vb[i]) return va[i] - vb[i];
  return 0;
}

// ---------------------------------------------------------------------------
// Journal des modifications

function ligneDuJournal(commit, depot) {
  const zone = commit.zone ? `**${commit.zone} :** ` : "";
  let lien = "";
  if (commit.pr)
    lien = depot ? ` ([#${commit.pr}](${depot}/pull/${commit.pr}))` : ` (#${commit.pr})`;
  else if (commit.sha) {
    const court = commit.sha.slice(0, 7);
    lien = depot ? ` ([${court}](${depot}/commit/${commit.sha}))` : ` (${court})`;
  }
  return `- ${zone}${commit.description}${lien}`;
}

/**
 * Rédige la section d'une version pour CHANGELOG.md.
 * @param {{version: string, precedente: string|null, date: string, commits: object[],
 *   depot?: string|null}} options
 */
export function redigerSection({ version, precedente, date, commits, depot = null }) {
  let lienVersion = "";
  if (depot) {
    lienVersion = precedente
      ? `(${depot}/compare/v${precedente}...v${version})`
      : `(${depot}/releases/tag/v${version})`;
  }
  const lignes = [`## [${version}]${lienVersion} - ${date}`, ""];

  const cassants = commits.filter((c) => c.cassant);
  if (cassants.length > 0) {
    lignes.push("### ⚠ Changements cassants", "");
    for (const c of cassants) {
      const texte = c.noteCassante ? { ...c, description: c.noteCassante } : c;
      lignes.push(ligneDuJournal(texte, depot));
    }
    lignes.push("");
  }

  for (const { type, titre } of RUBRIQUES) {
    const liste = commits.filter((c) => c.type === type);
    if (liste.length === 0) continue;
    lignes.push(`### ${titre}`, "");
    for (const c of liste) lignes.push(ligneDuJournal(c, depot));
    lignes.push("");
  }

  if (lignes.length === 2) lignes.push("Aucun changement visible : version de maintenance.", "");
  return lignes.join("\n");
}

/** Ajoute une section en tête du journal (sous l'en-tête), en créant le journal si besoin. */
export function ajouterAuJournal(journal, section) {
  const base = journal && journal.trim() ? journal : ENTETE_JOURNAL;
  const debut = base.search(/^## /m);
  if (debut === -1) return `${base.trimEnd()}\n\n${section.trimEnd()}\n`;
  return `${base.slice(0, debut)}${section.trimEnd()}\n\n${base.slice(debut)}`;
}

/** Retrouve les notes d'une version dans le journal (sans la ligne de titre), ou null. */
export function extraireNotes(journal, version) {
  const echappee = version.replace(/\./g, "\\.");
  const titre = new RegExp(`^## \\[?${echappee}\\]?(?:\\(|[ \\t]|$).*$`, "m");
  const trouve = titre.exec(journal ?? "");
  if (!trouve) return null;
  const suite = journal.slice(trouve.index + trouve[0].length);
  const fin = suite.search(/^## /m);
  return (fin === -1 ? suite : suite.slice(0, fin)).trim();
}

/**
 * Ancre GitHub d'un titre Markdown : texte visible en minuscules, sans ponctuation,
 * espaces remplacées par des tirets. « [0.6.0](lien) - 2026-12-01 » → « 060---2026-12-01 ».
 */
export function ancreGitHub(titre) {
  return titre
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** Titre de la section d'une version dans le journal (sans « ## »), ou null. */
function titreDeSection(journal, version) {
  const echappee = version.replace(/\./g, "\\.");
  const motif = new RegExp(`^## (\\[?${echappee}\\]?(?:\\(|[ \\t]|$).*)$`, "m");
  return motif.exec(journal ?? "")?.[1] ?? null;
}

/** Versions présentes dans le journal, de la plus récente à la plus ancienne, avec leur date. */
export function versionsDuJournal(journal) {
  const motif = /^## \[?(\d+\.\d+\.\d+)\]?.*?(\d{4}-\d{2}-\d{2})?\s*$/gm;
  return [...(journal ?? "").matchAll(motif)].map(([, version, date = null]) => ({
    version,
    date,
  }));
}

/** Rubriques du journal comptées dans les résumés, dans l'ordre d'affichage. */
const RUBRIQUES_RESUMEES = [
  { titre: "⚠ Changements cassants", un: "changement cassant", plusieurs: "changements cassants" },
  { titre: "Nouveautés", un: "nouveauté", plusieurs: "nouveautés" },
  { titre: "Corrections", un: "correction", plusieurs: "corrections" },
  {
    titre: "Performances",
    un: "amélioration des performances",
    plusieurs: "améliorations des performances",
  },
  { titre: "Annulations", un: "annulation", plusieurs: "annulations" },
];

/**
 * Lignes « - … » des notes d'une version, rubrique par rubrique, sans la zone en gras ni
 * le lien vers le commit ou la PR : « - **tauri :** ouvrir x ([abc](…)) » → « ouvrir x ».
 * @returns {{rubrique: string, texte: string}[]}
 */
export function elementsDesNotes(notes) {
  const elements = [];
  let rubrique = null;
  for (const ligne of (notes ?? "").split(/\r?\n/)) {
    const titre = /^### (.+?)\s*$/.exec(ligne);
    if (titre) rubrique = titre[1];
    else if (rubrique && ligne.startsWith("- ")) {
      const texte = ligne
        .slice(2)
        .replace(/^\*\*[^*]+\*\*\s*/, "")
        .replace(/\s*\((?:\[[^\]]*\]\([^)]*\)|#\d+|[0-9a-f]{7,40})\)\s*$/, "")
        .trim();
      elements.push({ rubrique, texte });
    }
  }
  return elements;
}

/** Nombre de changements par rubrique : ["2 nouveautés", "1 correction"], vide si aucun. */
export function compterChangements(notes) {
  const elements = elementsDesNotes(notes);
  const parties = [];
  for (const { titre, un, plusieurs } of RUBRIQUES_RESUMEES) {
    const n = elements.filter((e) => e.rubrique === titre).length;
    if (n) parties.push(`${n} ${n > 1 ? plusieurs : un}`);
  }
  return parties;
}

/** Lignes d'explication d'une version (le titre et les liens ne comptent pas). */
const LIGNES_DU_RESUME = 5;

/**
 * Résumé d'une version en 5 lignes au plus : un changement par ligne, les cassants
 * d'abord ; au-delà, la dernière ligne dit combien il en reste.
 */
export function resumeDeVersion(notes, lignes = LIGNES_DU_RESUME) {
  const vus = new Set();
  const elements = [];
  for (const { titre } of RUBRIQUES_RESUMEES) {
    for (const e of elementsDesNotes(notes)) {
      if (e.rubrique !== titre || vus.has(e.texte)) continue;
      vus.add(e.texte);
      const texte = e.texte.charAt(0).toUpperCase() + e.texte.slice(1);
      elements.push(titre.startsWith("⚠") ? `⚠ ${texte}` : texte);
    }
  }
  if (elements.length === 0) return ["- Version de maintenance, sans changement visible."];
  if (elements.length <= lignes) return elements.map((e) => `- ${e}`);
  const reste = elements.length - (lignes - 1);
  return [
    ...elements.slice(0, lignes - 1).map((e) => `- ${e}`),
    `- Et ${reste} autres changements.`,
  ];
}

/**
 * Texte court d'une Release GitHub : le résumé (5 lignes d'explication au plus) de la version puis un lien
 * vers RELEASES.md (toutes les versions et leurs fichiers) et vers la section de la version
 * dans CHANGELOG.md. Renvoie null si la version n'est pas dans le journal.
 * @param {string} journal contenu de CHANGELOG.md
 * @param {string} version numéro X.Y.Z
 * @param {string|null} depot adresse du dépôt (https://github.com/proprietaire/nom)
 */
export function texteDeRelease(journal, version, depot = null) {
  const titre = titreDeSection(journal, version);
  const notes = extraireNotes(journal, version);
  if (!titre || notes === null) return null;
  const base = depot ? `${depot}/blob/main/` : "";
  const ancre = ancreGitHub(titre);
  return [
    ...resumeDeVersion(notes),
    "",
    `Toutes les versions et leurs installateurs : [RELEASES.md](${base}RELEASES.md) · ` +
      `détail : [CHANGELOG.md](${base}CHANGELOG.md#${ancre}).`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Tableau des versions (RELEASES.md)

/**
 * Fichiers que tauri-action joint à chaque Release (GitHub remplace les espaces du nom par
 * des points). Les versions déjà publiées gardent la liste écrite dans RELEASES.md.
 */
const FICHIERS_PUBLIES = [
  { suffixe: "x64-setup.exe", libelle: "Windows, installateur (.exe)" },
  { suffixe: "x64_fr-FR.msi", libelle: "Windows, paquet MSI (.msi)" },
  { suffixe: "amd64.deb", libelle: "Linux, Debian et Ubuntu (.deb)" },
  { suffixe: "amd64.AppImage", libelle: "Linux, toutes distributions (.AppImage)" },
];

const ENTETE_RELEASES = `# Versions

Toutes les versions publiées d'Augmented PC Deck, de la plus récente à la plus ancienne.
Ce fichier est écrit automatiquement à chaque version (voir \`CONTRIBUTING.md\`) : ne pas
le modifier à la main. Le détail de chaque version est dans [CHANGELOG.md](CHANGELOG.md).
`;

const LIGNE_DU_TABLEAU = /^\| \[?(\d+\.\d+\.\d+)\]?.*\| (<details>.*<\/details>) \|\s*$/;

/** Cellule « Fichiers » d'une version : une liste dépliante de liens de téléchargement. */
export function celluleFichiers(version, { depot = null, produit = "Augmented PC Deck" } = {}) {
  const nom = produit.replace(/ /g, ".");
  const liens = FICHIERS_PUBLIES.map(({ suffixe, libelle }) => {
    const fichier = `${nom}_${version}_${suffixe}`;
    return depot
      ? `<a href="${depot}/releases/download/v${version}/${fichier}">${libelle}</a>`
      : libelle;
  });
  return `<details><summary>Télécharger</summary>${liens.join("<br>")}</details>`;
}

function dateEnFrancais(date) {
  if (!date) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/**
 * Rédige RELEASES.md à partir du journal : le résumé de la dernière version (5 lignes
 * d'explication au plus), puis le tableau Version | Changements | Fichiers de toutes les versions.
 * @param {string} journal contenu de CHANGELOG.md
 * @param {{depot?: string|null, produit?: string, existant?: string}} options existant :
 *   contenu actuel de RELEASES.md, dont on garde la liste de fichiers des versions déjà là.
 */
export function redigerReleases(journal, { depot = null, produit, existant = "" } = {}) {
  const versions = versionsDuJournal(journal);
  const fichiersConnus = new Map();
  for (const ligne of (existant ?? "").split(/\r?\n/)) {
    const trouve = LIGNE_DU_TABLEAU.exec(ligne);
    if (trouve) fichiersConnus.set(trouve[1], trouve[2]);
  }
  const lienRelease = (v) => (depot ? `[${v}](${depot}/releases/tag/v${v})` : v);

  const lignes = [ENTETE_RELEASES];
  const [derniere] = versions;
  if (derniere) {
    const date = derniere.date ? `, du ${dateEnFrancais(derniere.date)}` : "";
    lignes.push(
      `## Dernière version : ${lienRelease(derniere.version)}${date}`,
      "",
      ...resumeDeVersion(extraireNotes(journal, derniere.version)),
      "",
    );
  }

  lignes.push(
    "## Toutes les versions",
    "",
    "| Version | Changements | Fichiers |",
    "| --- | --- | --- |",
  );
  for (const { version, date } of versions) {
    const ancre = ancreGitHub(titreDeSection(journal, version));
    const parties = compterChangements(extraireNotes(journal, version));
    const changements = (parties.length ? parties : ["maintenance"])
      .map((partie) => `[${partie}](CHANGELOG.md#${ancre})`)
      .join("<br>");
    const quand = date ? `<br>${dateEnFrancais(date)}` : "";
    const fichiers = fichiersConnus.get(version) ?? celluleFichiers(version, { depot, produit });
    lignes.push(`| ${lienRelease(version)}${quand} | ${changements} | ${fichiers} |`);
  }
  return `${lignes.join("\n")}\n`;
}

// ---------------------------------------------------------------------------
// Fichiers qui portent le numéro de version

/** Remplace la première clé "version" d'un JSON sans toucher au reste de la mise en forme. */
export function remplacerVersionJson(texte, version) {
  const nouveau = texte.replace(/("version"\s*:\s*")[^"]*(")/, `$1${version}$2`);
  if (JSON.parse(nouveau).version !== version) {
    throw new Error("la clé « version » de premier niveau n'a pas été trouvée");
  }
  return nouveau;
}

/** package-lock.json : la version apparaît à la racine et dans packages[""]. */
export function remplacerVersionVerrouNpm(texte, version) {
  const donnees = JSON.parse(texte);
  donnees.version = version;
  if (donnees.packages?.[""]) donnees.packages[""].version = version;
  return `${JSON.stringify(donnees, null, 2)}\n`;
}

/** Cargo.toml : la clé version de la section [package]. */
export function remplacerVersionCargo(texte, version) {
  const motif = /(^\[package\][^[]*?^version\s*=\s*")[^"]*(")/m;
  if (!motif.test(texte)) throw new Error("version introuvable dans la section [package]");
  return texte.replace(motif, `$1${version}$2`);
}

export function nomDuCrate(cargoToml) {
  const trouve = /^\[package\][^[]*?^name\s*=\s*"([^"]+)"/m.exec(cargoToml);
  if (!trouve) throw new Error("nom introuvable dans la section [package] de Cargo.toml");
  return trouve[1];
}

/** Cargo.lock : la version du paquet de l'application. */
export function remplacerVersionVerrouCargo(texte, nom, version) {
  const echappe = nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const motif = new RegExp(
    `(\\[\\[package\\]\\]\\r?\\nname = "${echappe}"\\r?\\nversion = ")[^"]*(")`,
  );
  if (!motif.test(texte)) throw new Error(`paquet « ${nom} » introuvable`);
  return texte.replace(motif, `$1${version}$2`);
}

function versionCargo(texte) {
  return /^\[package\][^[]*?^version\s*=\s*"([^"]*)"/m.exec(texte)?.[1] ?? null;
}

function versionVerrouCargo(texte, nom) {
  const echappe = nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const motif = new RegExp(
    `\\[\\[package\\]\\]\\r?\\nname = "${echappe}"\\r?\\nversion = "([^"]*)"`,
  );
  return motif.exec(texte)?.[1] ?? null;
}

/**
 * Liste des fichiers versionnés, avec comment lire et écrire leur version.
 * tauri.conf.json peut aussi pointer vers package.json ("version": "../package.json") :
 * dans ce cas il suit tout seul et on n'y touche pas.
 */
function fichiersVersionnes(racine) {
  const chemin = (p) => join(racine, p);
  const cargoToml = chemin("src-tauri/Cargo.toml");
  const nom = () => nomDuCrate(readFileSync(cargoToml, "utf8"));
  return [
    {
      fichier: "package.json",
      lire: (t) => JSON.parse(t).version,
      ecrire: remplacerVersionJson,
    },
    {
      fichier: "package-lock.json",
      lire: (t) => {
        const d = JSON.parse(t);
        return d.packages?.[""] && d.packages[""].version !== d.version
          ? "(incohérent)"
          : d.version;
      },
      ecrire: remplacerVersionVerrouNpm,
    },
    { fichier: "src-tauri/Cargo.toml", lire: versionCargo, ecrire: remplacerVersionCargo },
    {
      fichier: "src-tauri/Cargo.lock",
      lire: (t) => versionVerrouCargo(t, nom()),
      ecrire: (t, v) => remplacerVersionVerrouCargo(t, nom(), v),
    },
    {
      fichier: "src-tauri/tauri.conf.json",
      lire: (t) => JSON.parse(t).version,
      ecrire: remplacerVersionJson,
      suitPackageJson: (t) => /\.json$/.test(JSON.parse(t).version ?? ""),
    },
  ].map((f) => ({ ...f, chemin: chemin(f.fichier) }));
}

/** Écrit la version dans tous les fichiers présents. Renvoie la liste des fichiers modifiés. */
export function ecrireVersion(racine, version) {
  const modifies = [];
  for (const f of fichiersVersionnes(racine)) {
    if (!existsSync(f.chemin)) continue;
    const texte = readFileSync(f.chemin, "utf8");
    if (f.suitPackageJson?.(texte)) continue;
    try {
      writeFileSync(f.chemin, f.ecrire(texte, version));
    } catch (erreur) {
      throw new Error(`${f.fichier} : ${erreur.message}`, { cause: erreur });
    }
    modifies.push(f.fichier);
  }
  return modifies;
}

/** Compare les versions de tous les fichiers présents. */
export function verifierVersions(racine) {
  const versions = [];
  for (const f of fichiersVersionnes(racine)) {
    if (!existsSync(f.chemin)) continue;
    const texte = readFileSync(f.chemin, "utf8");
    if (f.suitPackageJson?.(texte)) continue;
    versions.push({ fichier: f.fichier, version: f.lire(texte) });
  }
  const reference = versions[0]?.version;
  const ecarts = versions.filter((v) => v.version !== reference);
  return { versions, ok: ecarts.length === 0 };
}

// ---------------------------------------------------------------------------
// Git

function git(racine, ...args) {
  return execFileSync("git", args, {
    cwd: racine,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

/** Dernière étiquette de version vX.Y.Z atteignable depuis HEAD, ou null. */
export function derniereEtiquette(racine) {
  try {
    return git(racine, "describe", "--tags", "--abbrev=0", "--match", "v[0-9]*.[0-9]*.[0-9]*");
  } catch {
    return null;
  }
}

function etiquetteExiste(racine, etiquette) {
  try {
    git(racine, "rev-parse", "--verify", "--quiet", `refs/tags/${etiquette}`);
    return true;
  } catch {
    return false;
  }
}

/** Commits depuis l'étiquette donnée (ou depuis le début), les plus anciens en premier. */
export function commitsDepuis(racine, etiquette) {
  const plage = etiquette ? [`${etiquette}..HEAD`] : ["HEAD"];
  const sortie = execFileSync(
    "git",
    ["log", "--no-merges", "--reverse", "--format=%H%x1f%B%x1e", ...plage],
    { cwd: racine, encoding: "utf8" },
  );
  return sortie
    .split("\x1e")
    .map((bloc) => bloc.trim())
    .filter(Boolean)
    .map((bloc) => {
      const [sha, message = ""] = bloc.split("\x1f");
      return analyserCommit(message, sha.trim());
    })
    .filter(Boolean);
}

function adresseDuDepot() {
  const { GITHUB_SERVER_URL: serveur, GITHUB_REPOSITORY: depot } = process.env;
  return serveur && depot ? `${serveur}/${depot}` : null;
}

// ---------------------------------------------------------------------------
// Commandes

/**
 * Décide de la prochaine étape.
 * - publier : la version des fichiers a une section dans CHANGELOG.md mais pas encore
 *   d'étiquette (cas juste après la fusion d'une PR de version) ;
 * - preparer : des commits visibles attendent une nouvelle version (ou une version est forcée) ;
 * - rien : sinon.
 */
export function etat(racine, { forcer = null } = {}) {
  const paquet = join(racine, "package.json");
  if (!existsSync(paquet)) {
    return { action: "rien", raison: "package.json absent : l'application n'est pas encore créée" };
  }
  const actuelle = JSON.parse(readFileSync(paquet, "utf8")).version;
  const cheminJournal = join(racine, "CHANGELOG.md");
  const journal = existsSync(cheminJournal) ? readFileSync(cheminJournal, "utf8") : "";

  if (!forcer && !etiquetteExiste(racine, `v${actuelle}`)) {
    const notes = extraireNotes(journal, actuelle);
    if (notes !== null) {
      const release = texteDeRelease(journal, actuelle, adresseDuDepot());
      return { action: "publier", version: actuelle, notes, release };
    }
  }

  const etiquette = derniereEtiquette(racine);
  const precedente = etiquette ? etiquette.replace(/^v/, "") : null;
  const commits = commitsDepuis(racine, etiquette);
  const montee = monteeDesCommits(commits);

  let version;
  if (forcer) {
    lireVersion(forcer);
    if (precedente && comparerVersions(forcer, precedente) <= 0) {
      throw new Error(`La version forcée ${forcer} doit être plus grande que ${precedente}`);
    }
    version = forcer;
  } else if (montee === "aucune") {
    return { action: "rien", raison: "aucun commit ajout, correction, perf ou annulation" };
  } else {
    // Première version : on garde celle déjà écrite dans les fichiers (0.1.0 au départ).
    version = precedente ? monterVersion(precedente, montee) : actuelle;
  }

  const section = redigerSection({
    version,
    precedente,
    date: new Date().toISOString().slice(0, 10),
    commits,
    depot: adresseDuDepot(),
  });
  return { action: "preparer", version, precedente, montee, section, commits };
}

export function preparer(racine, options) {
  const resultat = etat(racine, options);
  if (resultat.action !== "preparer") return resultat;
  const modifies = ecrireVersion(racine, resultat.version);
  const cheminJournal = join(racine, "CHANGELOG.md");
  const journal = existsSync(cheminJournal) ? readFileSync(cheminJournal, "utf8") : "";
  const nouveauJournal = ajouterAuJournal(journal, resultat.section);
  writeFileSync(cheminJournal, nouveauJournal);
  ecrireReleases(racine, nouveauJournal);
  return { ...resultat, modifies: [...modifies, "CHANGELOG.md", "RELEASES.md"] };
}

/** Nom de l'application (productName de tauri.conf.json), qui donne le nom des fichiers. */
function nomDuProduit(racine) {
  const chemin = join(racine, "src-tauri/tauri.conf.json");
  if (!existsSync(chemin)) return undefined;
  return JSON.parse(readFileSync(chemin, "utf8")).productName;
}

/** Réécrit RELEASES.md à partir du journal, en gardant les fichiers des versions déjà là. */
export function ecrireReleases(racine, journal) {
  const chemin = join(racine, "RELEASES.md");
  const existant = existsSync(chemin) ? readFileSync(chemin, "utf8") : "";
  const texte = redigerReleases(journal, {
    depot: adresseDuDepot(),
    produit: nomDuProduit(racine),
    existant,
  });
  writeFileSync(chemin, texte);
  return texte;
}

/** Écrit les sorties pour GitHub Actions (variable GITHUB_OUTPUT), si elle existe. */
function sortieActions(valeurs) {
  const fichier = process.env.GITHUB_OUTPUT;
  if (!fichier) return;
  for (const [cle, valeur] of Object.entries(valeurs)) {
    if (valeur === undefined || valeur === null) continue;
    const texte = String(valeur);
    if (texte.includes("\n")) {
      const fin = `FIN_${Math.random().toString(36).slice(2)}`;
      appendFileSync(fichier, `${cle}<<${fin}\n${texte}\n${fin}\n`);
    } else {
      appendFileSync(fichier, `${cle}=${texte}\n`);
    }
  }
}

function principal(args) {
  const racine = process.cwd();
  const [commande, ...reste] = args;
  const indice = reste.indexOf("--forcer");
  const forcer = indice === -1 ? null : reste[indice + 1] || null;

  switch (commande) {
    case "etat":
    case "preparer": {
      const r = commande === "etat" ? etat(racine, { forcer }) : preparer(racine, { forcer });
      if (r.action === "rien") console.log(`Rien à faire : ${r.raison}.`);
      else if (r.action === "publier") console.log(`Version ${r.version} prête à être publiée.`);
      else {
        const depuis = r.precedente ? `après ${r.precedente}` : "première version";
        console.log(`Prochaine version : ${r.version} (${depuis}, montée ${r.montee}).`);
        if (r.modifies) console.log(`Fichiers mis à jour : ${r.modifies.join(", ")}`);
        console.log(`\n${r.section}`);
      }
      sortieActions({
        action: r.action,
        version: r.version,
        notes: r.notes ?? r.section,
        release: r.release,
      });
      return 0;
    }
    case "notes": {
      const version = reste[0];
      const journal = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
      const notes = version ? extraireNotes(journal, version) : null;
      if (notes === null) {
        console.error(`✖ Aucune section pour la version « ${version ?? ""} » dans CHANGELOG.md`);
        return 1;
      }
      console.log(notes);
      return 0;
    }
    case "release": {
      const version = reste[0];
      const journal = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
      const texte = version ? texteDeRelease(journal, version, adresseDuDepot()) : null;
      if (texte === null) {
        console.error(`✖ Aucune section pour la version « ${version ?? ""} » dans CHANGELOG.md`);
        return 1;
      }
      console.log(texte);
      return 0;
    }
    case "releases": {
      const journal = existsSync("CHANGELOG.md") ? readFileSync("CHANGELOG.md", "utf8") : "";
      ecrireReleases(racine, journal);
      console.log("RELEASES.md réécrit à partir de CHANGELOG.md.");
      return 0;
    }
    case "verifier": {
      const { versions, ok } = verifierVersions(racine);
      if (versions.length === 0) {
        console.log("Aucun fichier versionné pour l'instant.");
        return 0;
      }
      for (const v of versions) console.log(`${ok ? "✔" : "•"} ${v.fichier} : ${v.version}`);
      if (!ok) {
        console.error(
          "✖ Les numéros de version ne sont pas les mêmes partout. " +
            "Ne les modifiez pas à la main : ils sont gérés par la PR de version.",
        );
        return 1;
      }
      return 0;
    }
    default:
      console.error(
        "Usage : node scripts/version/version.mjs <etat|preparer|notes|release|releases|verifier>",
      );
      return 2;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (erreur) {
    console.error(`✖ ${erreur.message}`);
    process.exitCode = 1;
  }
}
