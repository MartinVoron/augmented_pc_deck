// Pilote l'application Tauri compilée (tauri-driver + WebDriver) et la souris réelle
// du système (xdotool sous Linux). Lancé par `npm run test:natif`, sous Xvfb.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const RACINE = resolve(import.meta.dirname, "..");
const EXE = process.platform === "win32" ? ".exe" : "";
const APPLICATION =
  process.env.APP_NATIVE ?? join(RACINE, `src-tauri/target/debug/augmented-pc-deck${EXE}`);
const PORT = 4444;

// Dossier de configuration jetable : l'application y écrit ses réglages par défaut.
export function dossierConfig() {
  return mkdtempSync(join(tmpdir(), "apd-natif-"));
}

// Client WebDriver minimal (protocole W3C) : pas de dépendance, tauri-driver suffit.
async function requete(base, methode, chemin, corps) {
  const reponse = await fetch(base + chemin, {
    method: methode,
    headers: { "content-type": "application/json" },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  const json = await reponse.json();
  if (!reponse.ok) throw new Error(`WebDriver ${json.value?.error}: ${json.value?.message}`);
  return json.value;
}

// Ouvre l'application avec ~/.config redirigé vers `dossier` (XDG_CONFIG_HOME).
// Le pilote tauri-driver lance l'application avec son environnement.
export async function ouvrirApp(dossier) {
  const pilote = spawn("tauri-driver", ["--port", String(PORT)], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, XDG_CONFIG_HOME: dossier },
  });
  const base = `http://127.0.0.1:${PORT}`;
  let session;
  for (let essai = 0; !session; essai++) {
    try {
      session = await requete(base, "POST", "/session", {
        capabilities: { alwaysMatch: { "tauri:options": { application: APPLICATION } } },
      });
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
        execFileSync("pkill", ["-f", APPLICATION]);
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

// Déplace la souris réelle du système. Seul Linux (X11, sous Xvfb) est branché pour l'instant.
export function deplacerSouris({ x, y }) {
  if (process.platform !== "linux") throw new Error("souris réelle : Windows pas encore branché");
  execFileSync("xdotool", ["mousemove", String(x), String(y)]);
}

// Boutons de la souris réelle (1 = gauche) : appui et relâchement.
export function appuyerSouris(action) {
  if (process.platform !== "linux") throw new Error("souris réelle : Windows pas encore branché");
  execFileSync("xdotool", [action, "1"]);
}
