// Refait les visuels de la documentation : `npm run visuels`.
// Les captures vont dans docs/images/, la vidéo brute dans test-results/ (convertie
// ensuite par scripts/visuels/video.sh).
import { writeFileSync } from "node:fs";
import { test as base, type Page } from "@playwright/test";
import { emitTauriEvent, installTauriMock } from "../../e2e/tauri-mock";
import type { Config } from "../../src/lib/modules/settings";
import { demoConfig, demoReplies } from "./demo";

const OUT = "docs/images";
/** Fenêtre au format Moyen (6 × 4 cases). */
const WINDOW = { width: 1100, height: 700 };

type Theme = "glass" | "dark" | "light";

const test = base.extend<{ theme: Theme; extra: Parameters<typeof installTauriMock>[1] }>({
  theme: ["glass", { option: true }],
  extra: [{}, { option: true }],
  viewport: WINDOW,
  deviceScaleFactor: 2,
  page: async ({ page, theme, extra }, use) => {
    const config: Config = demoConfig(theme);
    await installTauriMock(page, { ...demoReplies(config), ...extra });
    await use(page);
  },
});

async function open(page: Page) {
  await page.goto("/");
  await page.getByRole("region", { name: "Horloge" }).first().waitFor();
  // Laisse les tuiles charger leurs données et les animations finir.
  await page.waitForTimeout(1200);
}

async function shot(page: Page, name: string) {
  await page.mouse.move(0, WINDOW.height - 1);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

for (const [theme, name] of [
  ["glass", "accueil"],
  ["dark", "theme-sombre"],
  ["light", "theme-clair"],
] as const) {
  test.describe(`thème ${name}`, () => {
    test.use({ theme });
    test(name, async ({ page }) => {
      await open(page);
      await shot(page, name);
    });
  });
}

test("pages", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: /Travail/ }).click();
  await page.waitForTimeout(800);
  await shot(page, "page-travail");
  await page.getByRole("tab", { name: /Détente/ }).click();
  await page.waitForTimeout(800);
  await shot(page, "page-detente");
});

/** Fond d'écran factice derrière l'encoche (la fenêtre ancrée est transparente). */
const DESKTOP = `html, body { background: radial-gradient(circle at 20% 30%, #3b4f8f, transparent 55%),
  radial-gradient(circle at 80% 70%, #1f7a7a, transparent 50%), #14182b !important; }`;

for (const edge of ["top", "left"] as const) {
  test.describe(`encoche ${edge}`, () => {
    test.use({
      viewport: edge === "top" ? { width: 1100, height: 400 } : { width: 760, height: 760 },
      extra: { dock_status: { edge, expanded: true } },
    });
    test(`encoche-${edge}`, async ({ page }) => {
      await page.goto("/");
      await page.addStyleTag({ content: DESKTOP });
      await page.waitForTimeout(1500);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/encoche-${edge}-ouverte.png` });
      await emitTauriEvent(page, "dock-state", { edge, expanded: false, refused: false });
      await page.waitForTimeout(1000);
      await page.screenshot({
        path: `${OUT}/encoche-${edge}-repliee.png`,
        clip:
          edge === "top"
            ? { x: 300, y: 0, width: 500, height: 120 }
            : { x: 0, y: 230, width: 220, height: 300 },
      });
    });
  });
}

test("mode édition et nouvelle page", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Modifier la disposition" }).click();
  await page.waitForTimeout(600);
  await shot(page, "pages-edition");
  await page.getByRole("button", { name: "Nouvelle page" }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/nouvelle-page.png` });
  await page.keyboard.press("Escape");
  await page
    .getByRole("region", { name: "Raccourcis" })
    .getByRole("button", { name: "Réglages de Raccourcis" })
    .click();
  await page
    .getByRole("dialog", { name: "Réglages de Raccourcis" })
    .getByRole("button", { name: "Raccourcis…" })
    .click();
  const dialog = page.getByRole("dialog", { name: /Raccourcis de/ });
  await dialog.getByRole("button", { name: "Modifier VS Code" }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/raccourcis-modifier.png` });
  await dialog.getByRole("button", { name: "Fermer" }).click();
  await page
    .getByRole("dialog", { name: "Réglages de Raccourcis" })
    .getByRole("button", { name: "Fermer" })
    .click();
  await page
    .getByRole("region", { name: "Météo" })
    .getByRole("button", { name: "Réglages de Météo" })
    .click();
  await page
    .getByRole("dialog", { name: "Réglages de Météo" })
    .getByRole("button", { name: "Ville…" })
    .click();
  const city = page.getByRole("dialog", { name: "Ville de la météo" });
  await city.getByRole("textbox", { name: "Nom de la ville" }).fill("Bay");
  await city.getByRole("button", { name: "Rechercher" }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/meteo-ville.png` });
});

test("tuiles en détail", async ({ page }) => {
  await open(page);
  await page.getByRole("region", { name: "Musique" }).screenshot({
    path: `${OUT}/musique-controles.png`,
  });
  await page
    .getByRole("region", { name: "Processeur et mémoire" })
    .getByRole("button", { name: "Voir les processus" })
    .click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/processus-liste.png` });
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: /Travail/ }).click();
  const focus = page.getByRole("region", { name: "Concentration" });
  await focus.getByRole("tab", { name: "Pomodoro" }).click();
  await page.waitForTimeout(500);
  await page.mouse.move(0, WINDOW.height - 1);
  await focus.screenshot({ path: `${OUT}/pomodoro.png` });
});

test("paramètres", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
  await page.waitForTimeout(600);
  await shot(page, "parametres-general");
  const sections = page.getByRole("navigation", { name: "Sections des paramètres" });
  await page
    .getByRole("region", { name: "Général" })
    .getByText("Encoche", { exact: true })
    .scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot(page, "parametres-formats");
  await sections.getByRole("button", { name: "Apparence" }).click();
  await page.waitForTimeout(600);
  await shot(page, "parametres-apparence");
  const pages = page.getByRole("navigation", { name: "Sous-pages d'apparence" });
  await pages.getByRole("button", { name: "Tuiles" }).click();
  await page.waitForTimeout(500);
  await shot(page, "parametres-apparence-tuiles");
  await pages.getByRole("button", { name: "Boutons" }).click();
  await page.waitForTimeout(500);
  await shot(page, "parametres-apparence-boutons");
  await sections.getByRole("button", { name: "Claude" }).click();
  await page.waitForTimeout(600);
  await shot(page, "claude-parametres");
});

test.describe("comptes à connecter", () => {
  test.use({ extra: { github_account: null, gmail_account: null } });
  test("connexions", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    const sections = page.getByRole("navigation", { name: "Sections des paramètres" });
    await sections.getByRole("button", { name: "GitHub" }).click();
    await page.waitForTimeout(600);
    await shot(page, "github-connexion");
    await sections.getByRole("button", { name: "Gmail" }).click();
    await page.waitForTimeout(600);
    await shot(page, "gmail-connexion");
  });
});

test.describe("vidéo", () => {
  test("video", async ({ browser }) => {
    const context = await browser.newContext({
      viewport: WINDOW,
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
      recordVideo: { dir: "test-results/video", size: WINDOW },
    });
    const page = await context.newPage();
    // Fond d'écran en vidéo (fichier fourni dans le dépôt), servi à la place du dégradé.
    const config = demoConfig();
    config.appearance = {
      theme: "glass",
      blur: 100,
      custom: {
        app: { opacity: 100 },
        notch: { opacity: 100 },
        notchPage: { opacity: 100 },
        background: "fond-demo.webm",
        backgroundOpacity: 55,
      },
    };
    // Fichier généré ainsi (ffmpeg 6.1, à refaire si le fond doit changer) :
    // ffmpeg -f lavfi -i "gradients=s=1100x700:d=8:r=25:c0=0x1d4ed8:c1=0x9333ea:c2=0xf97316:c3=0x0ea5e9:speed=0.02:nb_colors=4"
    //   -c:v libvpx-vp9 -b:v 0 -crf 28 -deadline good -cpu-used 4 -pix_fmt yuv420p -an scripts/visuels/fond-demo.webm
    await page.route("**/fonds/fond-demo.webm", (route) =>
      route.fulfill({ path: "scripts/visuels/fond-demo.webm", contentType: "video/webm" }),
    );
    await installTauriMock(page, {
      ...demoReplies(config),
      appearance_background_path: () => "/fonds/fond-demo.webm",
    });
    const start = Date.now();
    const pause = (ms: number) => page.waitForTimeout(ms);
    const glide = async (name: RegExp) => {
      const box = await page.getByRole("tab", { name }).boundingBox();
      if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
      await page.getByRole("tab", { name }).click();
    };
    await open(page);
    // Début utile de la vidéo, pour couper le chargement (voir video.sh).
    writeFileSync("test-results/video-debut.txt", String((Date.now() - start) / 1000));
    await page.mouse.move(700, 300, { steps: 15 });
    await pause(1200);
    await glide(/Travail/);
    await pause(1300);
    await glide(/Détente/);
    await pause(1300);
    await glide(/Accueil/);
    await pause(700);
    await page.getByRole("button", { name: "Ouvrir les paramètres" }).click();
    const sections = page.getByRole("navigation", { name: "Sections des paramètres" });
    await sections.getByRole("button", { name: "Apparence" }).click();
    await pause(500);
    const themes = page.getByRole("radiogroup", { name: "Thème" });
    for (const theme of ["Clair", "Sombre", "Verre macOS"]) {
      await themes.getByText(theme, { exact: true }).click();
      await pause(700);
    }
    await page.getByRole("button", { name: "Fermer les paramètres" }).click();
    await pause(400);
    // Ancrée en haut : l'encoche repliée, puis ouverte.
    await page.addStyleTag({ content: DESKTOP });
    await emitTauriEvent(page, "dock-state", { edge: "top", expanded: false, refused: false });
    await pause(1000);
    await emitTauriEvent(page, "dock-state", { edge: "top", expanded: true, refused: false });
    await pause(1500);
    const video = page.video();
    await context.close();
    await video?.saveAs("test-results/video.webm");
  });
});
