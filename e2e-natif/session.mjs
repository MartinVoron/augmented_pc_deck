// Pilote l'application Tauri compilée (tauri-driver + WebDriver) et la souris réelle
// du système : xdotool sous Linux (Xvfb), SendInput via souris.ps1 sous Windows.
import { spawn, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const RACINE = resolve(import.meta.dirname, "..");
const WINDOWS = process.platform === "win32";
const IDENTIFIANT = "fr.martinvoron.augmented-pc-deck";
const APPLICATION =
  process.env.APP_NATIVE ??
  join(RACINE, `src-tauri/target/debug/augmented-pc-deck${WINDOWS ? ".exe" : ""}`);
const PORT = 4444;

// Dossier de configuration. Linux : un dossier jetable (XDG_CONFIG_HOME). Windows : le
// dossier AppData de l'utilisateur, que Tauri lit sans variable d'environnement ; il est
// donc sauvegardé ici et remis en place par `sauvegarderConfig()`.
export function dossierConfig() {
  return WINDOWS ? process.env.APPDATA : mkdtempSync(join(tmpdir(), "apd-natif-"));
}

// Windows seulement : garde la configuration réelle de l'utilisateur et la remet en place.
// Renvoie la fonction de restauration (à appeler à la fin des tests).
export function sauvegarderConfig() {
  if (!WINDOWS) return () => {};
  const dossier = join(dossierConfig(), IDENTIFIANT);
  const copie = mkdtempSync(join(tmpdir(), "apd-natif-sauvegarde-"));
  const existait = existsSync(dossier);
  if (existait) cpSync(dossier, join(copie, "config"), { recursive: true });
  return () => {
    rmSync(dossier, { recursive: true, force: true });
    if (existait) cpSync(join(copie, "config"), dossier, { recursive: true });
    rmSync(copie, { recursive: true, force: true });
  };
}

// Client WebDriver minimal (protocole W3C) : pas de dépendance, tauri-driver suffit.
async function requete(base, methode, chemin, corps, delaiMs = 60000) {
  const reponse = await fetch(base + chemin, {
    method: methode,
    headers: { "content-type": "application/json" },
    body: corps === undefined ? undefined : JSON.stringify(corps),
    // Un pilote qui ne répond plus fait échouer le test, sans bloquer le job.
    signal: AbortSignal.timeout(delaiMs),
  });
  const json = await reponse.json();
  if (!reponse.ok) throw new Error(`WebDriver ${json.value?.error}: ${json.value?.message}`);
  return json.value;
}

// Ouvre l'application avec ~/.config redirigé vers `dossier` (XDG_CONFIG_HOME, Linux).
// Le pilote tauri-driver lance l'application avec son environnement.
// Ferme les restes d'une session précédente : une instance encore ouverte fait échouer
// la suivante (instance unique), et un pilote encore lié au port 4444 la bloque.
function nettoyer() {
  // Noms exacts (-x) pour les pilotes, chemin complet pour l'application : ne rien tuer d'autre.
  const cibles = WINDOWS
    ? [
        ["taskkill", ["/F", "/IM", "tauri-driver.exe"]],
        ["taskkill", ["/F", "/IM", "msedgedriver.exe"]],
        ["taskkill", ["/F", "/IM", basename(APPLICATION)]],
      ]
    : [
        ["pkill", ["-x", "tauri-driver"]],
        ["pkill", ["-x", "WebKitWebDriver"]],
        ["pkill", ["-f", APPLICATION]],
      ];
  for (const [commande, args] of cibles) {
    try {
      execFileSync(commande, args, { stdio: "ignore" });
    } catch {
      // Rien à fermer.
    }
  }
}

export async function ouvrirApp(dossier) {
  nettoyer();
  await wait(1000);
  const args = ["--port", String(PORT)];
  if (WINDOWS) args.push("--native-driver", process.env.NATIVE_DRIVER ?? "msedgedriver.exe");
  const pilote = spawn("tauri-driver", args, {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, XDG_CONFIG_HOME: dossier },
  });
  // Un pilote absent ou en erreur doit se voir tout de suite, pas après un délai.
  pilote.on("error", (erreur) => console.error("tauri-driver : échec du lancement", erreur));
  pilote.on("exit", (code) => console.error(`tauri-driver s'est arrêté (code ${code})`));
  const base = `http://127.0.0.1:${PORT}`;
  let session;
  for (let essai = 0; !session; essai++) {
    if (essai % 10 === 0) console.error(`session WebDriver : essai ${essai}`);
    try {
      session = await requete(
        base,
        "POST",
        "/session",
        { capabilities: { alwaysMatch: { "tauri:options": { application: APPLICATION } } } },
        180000,
      );
    } catch (erreur) {
      if (essai > 50) throw erreur;
      await wait(200);
    }
  }
  const chemin = `/session/${session.sessionId}`;
  const navigateur = {
    // Exécute `fn(...args)` dans la page et renvoie son résultat.
    execute: (fn, ...args) =>
      requete(base, "POST", `${chemin}/execute/sync`, {
        script: `return (${fn.toString()}).apply(null, arguments);`,
        args,
      }),
    // Attend que `condition()` soit vraie (dans la page) : true, ou false au bout de `delaiMs`.
    async attendre(condition, delaiMs = 6000) {
      const fin = Date.now() + delaiMs;
      while (Date.now() < fin) {
        if (await this.execute(condition)) return true;
        await wait(150);
      }
      return false;
    },
  };
  return {
    navigateur,
    async fermer() {
      await requete(base, "DELETE", chemin).catch(() => {});
      pilote.kill();
      // Une instance encore ouverte bloque la suivante (instance unique) : on la ferme aussi.
      await wait(300);
      try {
        if (WINDOWS)
          execFileSync("taskkill", ["/F", "/IM", basename(APPLICATION)], { stdio: "ignore" });
        else execFileSync("pkill", ["-f", APPLICATION], { stdio: "ignore" });
      } catch {
        // Aucune instance à fermer.
      }
      await wait(500);
    },
  };
}

// Coordonnées écran physiques du centre d'un élément (pour la souris réelle).
export async function pointEcran(navigateur, selecteur) {
  const data = await navigateur.execute((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: window.screenX + r.left + r.width / 2,
      y: window.screenY + r.top + r.height / 2,
      dpr: window.devicePixelRatio,
    };
  }, selecteur);
  if (!data) throw new Error(`élément introuvable : ${selecteur}`);
  return { x: Math.round(data.x * data.dpr), y: Math.round(data.y * data.dpr) };
}

// Commande de la souris réelle : xdotool (Linux, Xvfb) ou souris.ps1 (Windows, SendInput).
function souris(action, { x, y } = {}) {
  if (WINDOWS) {
    const script = join(import.meta.dirname, "souris.ps1");
    const args = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Action", action];
    if (x !== undefined) args.push("-X", String(x), "-Y", String(y));
    execFileSync("powershell", args);
    return;
  }
  if (action === "move") execFileSync("xdotool", ["mousemove", String(x), String(y)]);
  else if (action === "down") execFileSync("xdotool", ["mousedown", "1"]);
  else if (action === "up") execFileSync("xdotool", ["mouseup", "1"]);
  else if (action === "click") execFileSync("xdotool", ["click", "1"]);
}

export const deplacerSouris = (point) => souris("move", point);
export const appuyerSouris = (action) =>
  souris({ mousedown: "down", mouseup: "up", click: "click" }[action]);
