// Pilote l'application Tauri compilée (tauri-driver + WebDriver) et la souris réelle
// du système (xdotool sous Linux). Lancé par `npm run test:natif`, sous Xvfb.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { remote } from "webdriverio";

const RACINE = resolve(import.meta.dirname, "..");
const EXE = process.platform === "win32" ? ".exe" : "";
const APPLICATION =
  process.env.APP_NATIVE ?? join(RACINE, `src-tauri/target/debug/augmented-pc-deck${EXE}`);
const PORT = 4444;

// Dossier de configuration jetable : l'application y écrit ses réglages par défaut.
export function dossierConfig() {
  return mkdtempSync(join(tmpdir(), "apd-natif-"));
}

// Ouvre l'application avec ~/.config redirigé vers `dossier` (XDG_CONFIG_HOME).
// Le pilote tauri-driver lance l'application avec son environnement.
export async function ouvrirApp(dossier) {
  const pilote = spawn("tauri-driver", ["--port", String(PORT)], {
    stdio: ["ignore", "inherit", "inherit"],
    env: { ...process.env, XDG_CONFIG_HOME: dossier },
  });
  await wait(1500);
  const navigateur = await remote({
    hostname: "127.0.0.1",
    port: PORT,
    logLevel: "warn",
    capabilities: { "tauri:options": { application: APPLICATION } },
  });
  return {
    navigateur,
    async fermer() {
      await navigateur.deleteSession().catch(() => {});
      pilote.kill();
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
