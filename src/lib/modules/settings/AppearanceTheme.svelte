<!-- Sous-page « Thème » : thème, couleurs et transparence, image de fond, réinitialisation. -->
<script lang="ts">
  import { open } from "@tauri-apps/plugin-dialog";
  import { call } from "../../tauri";
  import {
    customize,
    MEDIA_ZOOM_MAX,
    resolveTheme,
    sanitizeAppearance,
    sanitizeMediaFocus,
    THEME_LABELS,
    zoneBase,
    zoneInk,
    type AppearanceSettings,
    type Customization,
    type MediaFocus,
    type Theme,
    type Zone,
  } from "../../appearance";
  import {
    backdrop,
    blurPreview,
    loadBackdrop,
    loadMedia,
    system,
  } from "../../appearance/state.svelte";
  import MediaLayer from "../../components/MediaLayer.svelte";
  import { settings, updateSettings } from "./state.svelte";

  let appearance = $derived(sanitizeAppearance(settings.config?.appearance));
  /** Valeur affichée : celle du curseur en cours de réglage, sinon celle enregistrée. */
  let blur = $derived(blurPreview.value ?? appearance.blur);
  let theme = $derived(resolveTheme(appearance, system.dark));
  let custom = $derived(appearance.custom);

  /** Zones réglables, dans l'ordre affiché. */
  const ZONES: { zone: Zone; label: string }[] = [
    { zone: "app", label: "Application" },
    { zone: "notch", label: "Encoche" },
    { zone: "notchPage", label: "Page de l'encoche" },
  ];

  /** Couleur et opacité d'une zone, avec leurs valeurs par défaut. */
  function surfaceOf(zone: Zone) {
    return custom?.[zone] ?? { opacity: 100 };
  }

  /** Délai sans mouvement du curseur avant d'enregistrer, en millisecondes. */
  const BLUR_SAVE_DELAY_MS = 400;
  let pendingSave: ReturnType<typeof setTimeout> | undefined;

  /**
   * Le curseur bouge : l'aperçu suit tout de suite, l'enregistrement attend qu'il
   * s'arrête. L'événement `change` du lâcher n'arrive pas toujours sous WebKitGTK
   * (bouton relâché hors du curseur, par exemple).
   */
  function previewBlur(value: number) {
    blurPreview.value = value;
    clearTimeout(pendingSave);
    pendingSave = setTimeout(() => void saveBlur(value), BLUR_SAVE_DELAY_MS);
  }

  /** Enregistre le niveau de flou, puis revient à la valeur enregistrée. */
  async function saveBlur(value: number) {
    clearTimeout(pendingSave);
    pendingSave = undefined;
    blurPreview.value = value;
    await change({ blur: value });
    if (blurPreview.value === value) blurPreview.value = null;
  }

  // Paramètres fermés pendant le réglage : la dernière valeur est quand même enregistrée.
  $effect(() => () => {
    if (pendingSave !== undefined && blurPreview.value !== null) void saveBlur(blurPreview.value);
  });

  function change(patch: Partial<AppearanceSettings>): Promise<void> {
    return updateSettings(
      (config) => (config.appearance = { ...sanitizeAppearance(config.appearance), ...patch }),
    );
  }

  /** Modifie les personnalisations (sans toucher au thème ni au flou). */
  function changeCustom(edit: (custom: Customization) => void): Promise<void> {
    return updateSettings((config) => (config.appearance = customize(config.appearance, edit)));
  }

  function changeSurface(
    zone: Zone,
    patch: { color?: string | null; text?: string | null; opacity?: number },
  ) {
    return changeCustom((next) => {
      const surface = next[zone];
      if (patch.opacity !== undefined) surface.opacity = patch.opacity;
      if (patch.color === null) delete surface.color;
      else if (patch.color !== undefined) surface.color = patch.color;
      if (patch.text === null) delete surface.text;
      else if (patch.text !== undefined) surface.text = patch.text;
    });
  }

  /** Remet une zone à sa couleur, son écriture et son opacité du thème. */
  function resetSurface(zone: Zone) {
    return changeSurface(zone, { color: null, text: null, opacity: 100 });
  }

  /** Transparence de l'image ou de la vidéo de fond ; 100 % est la valeur par défaut. */
  function changeBackgroundOpacity(value: number) {
    return changeCustom((next) => {
      if (value >= 100) delete next.backgroundOpacity;
      else next.backgroundOpacity = value;
    });
  }

  /** Formats acceptés par le sélecteur : images et vidéos (voir background.rs). */
  const MEDIA_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "mp4", "webm"];

  /** Choisit une image ou une vidéo, la copie dans la configuration et l'applique comme fond. */
  async function importBackground() {
    const path = await open({
      multiple: false,
      title: "Choisir une image ou une vidéo de fond",
      filters: [
        { name: "Images et vidéos", extensions: MEDIA_EXTENSIONS },
        { name: "Images", extensions: MEDIA_EXTENSIONS.slice(0, 6) },
        { name: "Vidéos", extensions: ["mp4", "webm"] },
      ],
    });
    if (typeof path !== "string") return;
    const name = await call("appearance_background_import", { path });
    const previous = custom?.background;
    await changeCustom((next) => (next.background = name));
    await loadBackdrop(name);
    if (previous) await removeCopy(previous);
  }

  /** Champs de personnalisation qui portent une image ou une vidéo copiée. */
  type MediaField = "notchPageBackground" | "notchMedia";

  /** Choisit une image ou une vidéo pour un champ, la copie et l'applique. */
  async function pickMedia(field: MediaField) {
    const path = await open({
      multiple: false,
      title: "Choisir une image ou une vidéo",
      filters: [{ name: "Images et vidéos", extensions: MEDIA_EXTENSIONS }],
    });
    if (typeof path !== "string") return;
    const name = await call("appearance_background_import", { path });
    const previous = custom?.[field];
    await changeCustom((next) => {
      next[field] = name;
      if (field === "notchMedia") delete next.notchMediaFocus;
    });
    await loadMedia(name);
    if (previous) await removeCopy(previous);
  }

  /** Retire le média d'un champ et son fichier copié, avec sa transparence. */
  async function removeMedia(field: MediaField) {
    const name = custom?.[field];
    if (!name) return;
    await changeCustom((next) => {
      delete next[field];
      delete next[OPACITY_OF[field]];
      if (field === "notchMedia") delete next.notchMediaFocus;
    });
    await removeCopy(name);
  }

  /** Champ de transparence de chaque média de l'encoche. */
  const OPACITY_OF = {
    notchPageBackground: "notchPageBackgroundOpacity",
    notchMedia: "notchMediaOpacity",
  } as const;

  /** Règle la transparence d'un média de l'encoche ; 100 % est la valeur par défaut. */
  function changeMediaOpacity(field: MediaField, value: number) {
    return changeCustom((next) => {
      if (value >= 100) delete next[OPACITY_OF[field]];
      else next[OPACITY_OF[field]] = value;
    });
  }

  /** Cadrage par défaut du média de l'encoche : centre et zoom 100 %. */
  const DEFAULT_FOCUS: MediaFocus = { x: 50, y: 50, zoom: 100 };

  /** Cadrage pendant un glissement ou un réglage, avant enregistrement. */
  let framing: MediaFocus | undefined = $state();
  let framed = $derived(framing ?? custom?.notchMediaFocus ?? DEFAULT_FOCUS);
  let drag: { x: number; y: number; start: MediaFocus; width: number; height: number } | undefined;

  function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  /** Enregistre le cadrage (absent s'il est celui par défaut), puis revient à l'enregistré. */
  function saveFocus(next: MediaFocus) {
    framing = undefined;
    return changeCustom((draft) => {
      const focus = sanitizeMediaFocus(next);
      if (focus) draft.notchMediaFocus = focus;
      else delete draft.notchMediaFocus;
    });
  }

  /** Glisser : l'image suit le pointeur, le cadrage est enregistré au relâchement. */
  function startFraming(event: PointerEvent) {
    const frame = event.currentTarget as HTMLElement;
    frame.setPointerCapture(event.pointerId);
    drag = {
      x: event.clientX,
      y: event.clientY,
      start: framed,
      width: frame.clientWidth,
      height: frame.clientHeight,
    };
  }

  function moveFraming(event: PointerEvent) {
    if (!drag) return;
    framing = {
      x: clamp(drag.start.x - ((event.clientX - drag.x) / drag.width) * 100, 0, 100),
      y: clamp(drag.start.y - ((event.clientY - drag.y) / drag.height) * 100, 0, 100),
      zoom: drag.start.zoom,
    };
  }

  function endFraming() {
    const next = framing;
    drag = undefined;
    if (next) void saveFocus(next);
  }

  /** Flèches : l'image se déplace de 5 %, comme avec un glissement. */
  const NUDGE: Record<string, [number, number]> = {
    ArrowLeft: [5, 0],
    ArrowRight: [-5, 0],
    ArrowUp: [0, 5],
    ArrowDown: [0, -5],
  };

  function nudgeFraming(event: KeyboardEvent) {
    const move = NUDGE[event.key];
    if (!move) return;
    event.preventDefault();
    void saveFocus({
      x: clamp(framed.x + move[0], 0, 100),
      y: clamp(framed.y + move[1], 0, 100),
      zoom: framed.zoom,
    });
  }

  /** Retire l'image de fond et son fichier copié. */
  async function removeBackground() {
    const name = custom?.background;
    if (!name) return;
    await changeCustom((next) => {
      delete next.background;
      delete next.backgroundOpacity;
    });
    await removeCopy(name);
  }

  /** Supprime une copie d'image ; un échec ne bloque pas le réglage. */
  async function removeCopy(name: string) {
    try {
      await call("appearance_background_remove", { name });
    } catch {
      // Fichier introuvable ou verrouillé : il reste dans la configuration, sans effet.
    }
  }

  /** Remet toutes les personnalisations de la sous-page à leur valeur par défaut. */
  async function resetAll() {
    const name = custom?.background;
    const mediaNames = [custom?.notchPageBackground, custom?.notchMedia];
    await changeCustom((next) => {
      for (const { zone } of ZONES) next[zone] = { opacity: 100 };
      delete next.notchMediaFocus;
      delete next.background;
      delete next.backgroundOpacity;
      delete next.notchPageBackground;
      delete next.notchMedia;
      delete next.notchPageBackgroundOpacity;
      delete next.notchMediaOpacity;
    });
    if (name) await removeCopy(name);
    for (const copy of mediaNames) {
      if (copy) await removeCopy(copy);
    }
  }
</script>

{#if settings.config}
  <h3>Thème</h3>
  <div class="themes" role="radiogroup" aria-label="Thème">
    {#each Object.entries(THEME_LABELS) as [theme, label] (theme)}
      <label class="theme" class:selected={appearance.theme === theme}>
        <input
          type="radio"
          name="theme"
          value={theme}
          checked={appearance.theme === theme}
          onchange={() => change({ theme: theme as Theme })}
        />
        <span class="preview {theme}" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
        {label}
      </label>
    {/each}
  </div>

  <h3>Couleurs et transparence</h3>
  {#each ZONES as { zone, label } (zone)}
    {@const surface = surfaceOf(zone)}
    <div class="surface">
      <span class="name">{label}</span>
      <input
        type="color"
        aria-label="Couleur : {label}"
        value={surface.color ?? zoneBase(zone, theme)}
        onchange={(event) => changeSurface(zone, { color: event.currentTarget.value })}
      />
      <input
        type="color"
        aria-label="Couleur d'écriture : {label}"
        title="Couleur d'écriture"
        value={zoneInk(surface, zone, theme)}
        onchange={(event) => changeSurface(zone, { text: event.currentTarget.value })}
      />
      <span class="slider">
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          aria-label="Opacité : {label}"
          value={surface.opacity}
          onchange={(event) => changeSurface(zone, { opacity: Number(event.currentTarget.value) })}
        />
        <output>{surface.opacity} %</output>
      </span>
      <button
        type="button"
        class="key small"
        disabled={surface.color === undefined &&
          surface.text === undefined &&
          surface.opacity === 100}
        onclick={() => resetSurface(zone)}
      >
        Défaut
      </button>
    </div>
  {/each}
  <p class="hint">
    Une couleur remplace celle du thème ; la couleur d'écriture (à droite) remplace celle qui se lit
    sur le fond. L'opacité est la transparence de la zone : 0 % la rend invisible. L'encoche garde
    sa forme ; sa couleur est celle de son fond.
  </p>

  <h3>Image de fond</h3>
  <div class="backdrop">
    {#if backdrop.url}
      <img class="thumb" src={backdrop.url} alt="Aperçu du fond" />
    {:else if backdrop.video}
      <video class="thumb" src={backdrop.video} aria-label="Aperçu de la vidéo de fond" muted
      ></video>
    {:else}
      <span class="thumb empty" aria-hidden="true"></span>
    {/if}
    <span class="backdrop-actions">
      <button type="button" class="key" onclick={importBackground}>
        Choisir une image ou une vidéo…
      </button>
      {#if custom?.background}
        <button type="button" class="key" onclick={removeBackground}>Retirer</button>
      {/if}
    </span>
  </div>
  {#if custom?.background}
    <div class="field">
      <label for="background-opacity">Transparence du fond</label>
      <span class="slider">
        <input
          id="background-opacity"
          type="range"
          min="0"
          max="100"
          step="5"
          value={custom.backgroundOpacity ?? 100}
          aria-valuetext="{custom.backgroundOpacity ?? 100} %"
          onchange={(event) => changeBackgroundOpacity(Number(event.currentTarget.value))}
        />
        <output for="background-opacity">{custom.backgroundOpacity ?? 100} %</output>
      </span>
    </div>
  {/if}
  <p class="hint">
    L'image ou la vidéo couvre le fond de l'application et remplace le dégradé du thème. Une vidéo
    est lue en boucle, sans son, et se met en pause quand la fenêtre est masquée. Elles sont copiées
    dans la configuration de l'application (vidéo : 200 Mo au plus, MP4 ou WebM).
  </p>

  <h3>Page de l'encoche et encoche repliée</h3>
  <div class="backdrop">
    <span class="media-thumb" aria-hidden="true">
      {#if custom?.notchPageBackground}<MediaLayer name={custom.notchPageBackground} />{/if}
    </span>
    <span class="backdrop-actions">
      <button type="button" class="key" onclick={() => pickMedia("notchPageBackground")}>
        Fond de la page…
      </button>
      {#if custom?.notchPageBackground}
        <button type="button" class="key" onclick={() => removeMedia("notchPageBackground")}>
          Retirer
        </button>
      {/if}
    </span>
  </div>
  {#if custom?.notchPageBackground}
    <div class="field">
      <label for="notch-page-opacity">Transparence du fond de la page</label>
      <span class="slider">
        <input
          id="notch-page-opacity"
          type="range"
          min="0"
          max="100"
          step="5"
          value={custom.notchPageBackgroundOpacity ?? 100}
          aria-valuetext="{custom.notchPageBackgroundOpacity ?? 100} %"
          onchange={(event) =>
            changeMediaOpacity("notchPageBackground", Number(event.currentTarget.value))}
        />
        <output for="notch-page-opacity">{custom.notchPageBackgroundOpacity ?? 100} %</output>
      </span>
    </div>
  {/if}
  <div class="backdrop">
    <span class="media-thumb round" aria-hidden="true">
      {#if custom?.notchMedia}<MediaLayer name={custom.notchMedia} />{/if}
    </span>
    <span class="backdrop-actions">
      <button type="button" class="key" onclick={() => pickMedia("notchMedia")}>
        Image ou vidéo de l'encoche…
      </button>
      {#if custom?.notchMedia}
        <button type="button" class="key" onclick={() => removeMedia("notchMedia")}>
          Retirer
        </button>
      {/if}
    </span>
  </div>
  {#if custom?.notchMedia}
    <div class="field">
      <label for="notch-media-opacity">Transparence du média de l'encoche</label>
      <span class="slider">
        <input
          id="notch-media-opacity"
          type="range"
          min="0"
          max="100"
          step="5"
          value={custom.notchMediaOpacity ?? 100}
          aria-valuetext="{custom.notchMediaOpacity ?? 100} %"
          onchange={(event) => changeMediaOpacity("notchMedia", Number(event.currentTarget.value))}
        />
        <output for="notch-media-opacity">{custom.notchMediaOpacity ?? 100} %</output>
      </span>
    </div>
    <div class="field framing">
      <span class="name" id="notch-media-framing">Partie affichée</span>
      <!-- Cadrage au glisser et aux flèches, nommé par son libellé. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex,a11y_no_noninteractive_element_interactions -->
      <span
        class="focus-frame"
        role="application"
        aria-labelledby="notch-media-framing"
        tabindex="0"
        onpointerdown={startFraming}
        onpointermove={moveFraming}
        onpointerup={endFraming}
        onpointercancel={endFraming}
        onkeydown={nudgeFraming}
      >
        <MediaLayer name={custom.notchMedia} focus={framed} />
      </span>
      <span class="slider">
        <label for="notch-media-zoom">Zoom</label>
        <input
          id="notch-media-zoom"
          type="range"
          min="100"
          max={MEDIA_ZOOM_MAX}
          step="5"
          value={framed.zoom}
          aria-valuetext="{framed.zoom} %"
          oninput={(event) => (framing = { ...framed, zoom: Number(event.currentTarget.value) })}
          onchange={(event) => saveFocus({ ...framed, zoom: Number(event.currentTarget.value) })}
        />
        <output for="notch-media-zoom">{framed.zoom} %</output>
      </span>
      <button type="button" class="key" onclick={() => saveFocus(DEFAULT_FOCUS)}>
        Recentrer
      </button>
    </div>
  {/if}
  <p class="hint">
    Le fond de la page remplace la couleur de la page de l'encoche. L'image ou la vidéo de l'encoche
    remplace le logo quand l'encoche repliée est noire avec le logo. Elles suivent les mêmes règles
    que le fond de l'application (MP4 ou WebM, 200 Mo au plus).
  </p>

  <div class="reset">
    <button type="button" class="key" onclick={resetAll}>Réinitialiser</button>
  </div>

  <h3>Flou</h3>
  <div class="field">
    <label for="glass-blur">Flou des tuiles</label>
    <span class="slider">
      <input
        id="glass-blur"
        type="range"
        min="0"
        max="100"
        step="5"
        value={blur}
        disabled={appearance.theme !== "glass"}
        aria-valuetext="{blur} %"
        oninput={(event) => previewBlur(Number(event.currentTarget.value))}
        onchange={(event) => saveBlur(Number(event.currentTarget.value))}
      />
      <output for="glass-blur">{blur} %</output>
    </span>
  </div>
  {#if appearance.theme === "glass"}
    <!-- Aperçu en direct : une tuile posée sur des formes, pour voir le flou. -->
    <div class="blur-sample" aria-hidden="true">
      <span class="shape one"></span>
      <span class="shape two"></span>
      <span class="shape three"></span>
      <span class="sample-text">Aa</span>
      <span class="sample-tile">Tuile</span>
    </div>
  {/if}
  <p class="hint">
    {#if appearance.theme === "glass"}
      100 % : tuiles en verre dépoli. 0 % : tuiles transparentes, sans flou.
    {:else}
      Le flou ne concerne que le thème Verre macOS.
    {/if}
  </p>
{/if}

<style>
  h3 {
    margin: 1.25rem 0 0.25rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  h3:first-child {
    margin-top: 0;
  }

  .themes {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    padding: 0.5rem 0;
  }

  .theme {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.5rem;
    border: 2px solid transparent;
    border-radius: 0.75rem;
    font-size: 0.875rem;
    text-align: center;
    cursor: pointer;
  }

  .theme.selected {
    border-color: var(--color-accent);
  }

  .theme:has(input:focus-visible) {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  input[type="radio"] {
    position: absolute;
    opacity: 0;
    pointer-events: none;
  }

  /* Petit aperçu de chaque thème : trois tuiles sur son fond. */
  .preview {
    display: grid;
    grid-template-columns: 2fr 1fr;
    gap: 4px;
    width: 8rem;
    height: 4.5rem;
    padding: 6px;
    border-radius: 0.5rem;
  }

  .preview span {
    border-radius: 4px;
  }

  .preview span:first-child {
    grid-row: span 2;
  }

  /* Les aperçus montrent chaque thème quel que soit le thème affiché :
     leurs couleurs reprennent celles de theme.css. */
  .preview.glass {
    background:
      radial-gradient(80% 90% at 0% 0%, #6b2fd0, transparent 70%),
      radial-gradient(70% 80% at 100% 0%, #c2356f, transparent 70%),
      radial-gradient(80% 80% at 70% 110%, #0c8a8a, transparent 70%), #0b0a14;
  }

  .preview.glass span {
    border: 1px solid rgb(255 255 255 / 14%);
    border-radius: 6px;
    background: rgb(12 10 24 / 50%);
  }

  .preview.dark {
    background: #0a0b0e;
  }

  .preview.dark span {
    border: 1px solid #262a33;
    background: #14161b;
  }

  .preview.light {
    background: #eef0f4;
  }

  .preview.light span {
    border: 1px solid rgb(16 24 40 / 10%);
    background: #fff;
  }

  /* « Comme Windows » : moitié Sombre, moitié Clair. */
  .preview.system {
    background: linear-gradient(135deg, #0a0b0e 50%, #eef0f4 50%);
  }

  .preview.system span {
    border: 1px solid rgb(127 127 127 / 40%);
    background: rgb(127 127 127 / 25%);
  }

  .blur-sample {
    position: relative;
    height: 6.5rem;
    margin: 0.25rem 0;
    overflow: hidden;
    border-radius: 0.75rem;
    background: var(--app-bg);
  }

  .shape {
    position: absolute;
    border-radius: 50%;
  }

  .shape.one {
    top: 0.8rem;
    left: 18%;
    width: 3.5rem;
    height: 3.5rem;
    background: #ffd60a;
  }

  .shape.two {
    top: 2.5rem;
    left: 42%;
    width: 4.5rem;
    height: 4.5rem;
    background: #ff453a;
  }

  .shape.three {
    top: 0.6rem;
    left: 62%;
    width: 3rem;
    height: 3rem;
    border-radius: 0.5rem;
    background: #30d158;
  }

  .sample-text {
    position: absolute;
    top: 1.6rem;
    left: 30%;
    font-size: 2.5rem;
    font-weight: 700;
    color: #fff;
  }

  /* Mêmes réglages que les vraies tuiles (Tile.svelte), suivis en direct. */
  .sample-tile {
    position: absolute;
    inset: 1.25rem 32% 1.25rem 30%;
    display: grid;
    place-items: center;
    border: 1px solid var(--tile-border);
    border-radius: var(--tile-radius);
    background: var(--tile-bg);
    color: var(--color-text);
    font-size: 0.875rem;
    backdrop-filter: var(--tile-backdrop);
  }

  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.5rem 0;
  }

  .slider {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  input[type="range"] {
    width: 12rem;
    accent-color: var(--color-accent);
    cursor: pointer;
  }

  input[type="range"]:disabled {
    opacity: 0.5;
    cursor: default;
  }

  output {
    min-width: 3.5rem;
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .surface {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    padding: 0.4rem 0;
  }

  .surface .name {
    min-width: 10rem;
  }

  .surface input[type="color"] {
    width: 2.5rem;
    height: 2rem;
    padding: 0;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: none;
    cursor: pointer;
  }

  .backdrop {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem 0;
  }

  /* Aperçu d'un média de l'encoche ou de sa page : le média remplit la case. */
  .media-thumb {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    width: 6rem;
    height: 3.6rem;
    border-radius: 0.5rem;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
  }

  .framing {
    flex-wrap: wrap;
  }

  /* Aperçu du cadrage : glisser pour déplacer l'image, flèches au clavier. */
  .focus-frame {
    position: relative;
    isolation: isolate;
    overflow: hidden;
    width: 14rem;
    height: 4.5rem;
    border-radius: 1.2rem;
    border: 1px solid var(--color-border);
    background: var(--color-surface);
    cursor: grab;
    touch-action: none;
  }

  .focus-frame:active {
    cursor: grabbing;
  }

  .focus-frame:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .media-thumb.round {
    width: 3.6rem;
    border-radius: 0.6rem;
  }

  .thumb {
    width: 6rem;
    height: 3.6rem;
    object-fit: cover;
    border-radius: 0.5rem;
    border: 1px solid var(--color-border);
  }

  .thumb.empty {
    display: block;
    background: var(--color-surface);
  }

  .backdrop-actions {
    display: flex;
    gap: 0.5rem;
  }

  .reset {
    display: flex;
    justify-content: flex-end;
    margin-top: 1rem;
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }
</style>
