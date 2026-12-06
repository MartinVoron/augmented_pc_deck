<!-- Section « Général » : langue, notifications, fenêtre, encoche et démarrage. -->
<script lang="ts">
  import NotchPreview from "../../components/NotchPreview.svelte";
  import Toggle from "../../components/Toggle.svelte";
  import { DOCK_EDGE_LABELS, type DockEdge, type NotchStyle } from "../../dock";
  import {
    cleanNotchCustom,
    NOTCH_CUSTOM_LIMITS,
    notchBand,
    notchShape,
    SIZE_PRESET_LABELS,
    SIZE_PRESETS,
    WINDOW_PRESETS,
    type SizePreset,
  } from "../../grid/sizes";
  import { windowGrid } from "../../grid/windowGrid.svelte";
  import { sendNotification } from "../../notifications";
  import GridPreview from "./GridPreview.svelte";
  import { getAutostart, setAutostart } from ".";
  import ShortcutField from "./ShortcutField.svelte";
  import { settings, updateSettings } from "./state.svelte";

  let testMessage = $state("");

  let windowSize = $derived(settings.config?.window.windowSize ?? "medium");
  let notchSize = $derived(settings.config?.window.notchSize ?? "small");
  let notchGrid = $derived(cleanNotchCustom(settings.config?.window.notchGrid));
  let band = $derived(notchBand(notchSize, notchGrid));
  /** Grille de la fenêtre : celle du format, ou celle mesurée en Personnalisé. */
  let windowShape = $derived(
    windowSize === "custom"
      ? { columns: windowGrid.columns, rows: windowGrid.rows }
      : WINDOW_PRESETS[windowSize],
  );

  function changeNotchGrid(key: "columns" | "rows", value: number) {
    void updateSettings(
      (config) => (config.window.notchGrid = cleanNotchCustom({ ...notchGrid, [key]: value })),
    );
  }
  let autostart = $state<boolean | null>(null);
  let autostartError = $state("");

  // Le lancement au démarrage est lu dans le système, pas dans la configuration.
  getAutostart()
    .then((enabled) => (autostart = enabled))
    .catch((e: Error) => (autostartError = e.message));

  async function changeAutostart(enabled: boolean) {
    try {
      await setAutostart(enabled);
      autostart = enabled;
      autostartError = "";
    } catch (e) {
      autostartError = (e as Error).message;
    }
  }

  async function sendTest() {
    try {
      const sent = await sendNotification({
        title: "Augmented PC Deck",
        body: "Les notifications fonctionnent.",
        sound: "default",
      });
      testMessage = sent ? "Notification envoyée." : "Les notifications sont coupées.";
    } catch (e) {
      testMessage = (e as Error).message;
    }
  }
</script>

{#if settings.config}
  <h3>Langue</h3>
  <label class="field">
    <span>Langue de l'interface</span>
    <select
      value={settings.config.general.language}
      onchange={(event) => {
        const language = event.currentTarget.value;
        void updateSettings((config) => (config.general.language = language));
      }}
    >
      <option value="fr">Français</option>
    </select>
  </label>

  <h3>Notifications</h3>
  <Toggle
    label="Afficher les notifications"
    checked={settings.config.general.notificationsEnabled}
    onchange={(enabled) =>
      updateSettings((config) => (config.general.notificationsEnabled = enabled))}
  />
  <div class="row">
    <button type="button" class="key" onclick={sendTest}>Envoyer une notification d'essai</button>
    {#if testMessage}<span class="hint" role="status">{testMessage}</span>{/if}
  </div>
  <Toggle
    label="Mode focus (sans notifications, tâches à faire seulement)"
    checked={settings.config.general.focusMode ?? false}
    onchange={(focusMode) => updateSettings((config) => (config.general.focusMode = focusMode))}
  />

  <h3>Fenêtre</h3>
  <Toggle
    label="Toujours au premier plan"
    checked={settings.config.window.alwaysOnTop}
    onchange={(enabled) => updateSettings((config) => (config.window.alwaysOnTop = enabled))}
  />
  <Toggle
    label="Plein écran"
    checked={settings.config.window.fullscreen}
    onchange={(enabled) => updateSettings((config) => (config.window.fullscreen = enabled))}
  />
  <label class="field">
    <span>Taille de la fenêtre</span>
    <select
      value={windowSize}
      onchange={(event) => {
        const size = event.currentTarget.value as SizePreset;
        void updateSettings((config) => (config.window.windowSize = size));
      }}
    >
      {#each SIZE_PRESETS as size (size)}
        <option value={size}>{SIZE_PRESET_LABELS[size]}</option>
      {/each}
    </select>
  </label>
  {#if windowShape.columns > 0}
    <div class="row">
      <GridPreview shape={windowShape} label="Tuiles de la fenêtre" />
      <span class="hint">{windowShape.columns} × {windowShape.rows} cases</span>
    </div>
  {/if}
  <p class="hint">
    {windowSize === "custom"
      ? "Redimensionnez la fenêtre à la main : sa taille, sa position et son écran sont retenus."
      : "La fenêtre prend juste la place de ces cases (un peu moins si l'écran est trop petit). Une page pleine refuse une nouvelle tuile."}
  </p>
  <ShortcutField />

  <h3>Encoche</h3>
  <label class="field">
    <span>Ancrer au bord de l'écran</span>
    <select
      value={settings.config.window.dock ?? "none"}
      onchange={(event) => {
        const edge = event.currentTarget.value as DockEdge;
        void updateSettings((config) => (config.window.dock = edge));
      }}
    >
      {#each Object.entries(DOCK_EDGE_LABELS) as [edge, label] (edge)}
        <option value={edge}>{label}</option>
      {/each}
    </select>
  </label>
  <label class="field">
    <span>Encoche repliée</span>
    <select
      value={settings.config.window.notchStyle ?? "logo"}
      onchange={(event) => {
        const style = event.currentTarget.value as NotchStyle;
        void updateSettings((config) => (config.window.notchStyle = style));
      }}
    >
      <option value="logo">Noire avec le logo</option>
      <option value="black">Entièrement noire</option>
    </select>
  </label>
  <label class="field">
    <span>Taille du panneau ouvert</span>
    <select
      value={notchSize}
      onchange={(event) => {
        const size = event.currentTarget.value as SizePreset;
        void updateSettings((config) => (config.window.notchSize = size));
      }}
    >
      {#each SIZE_PRESETS as size (size)}
        <option value={size}>{SIZE_PRESET_LABELS[size]}</option>
      {/each}
    </select>
  </label>
  {#if notchSize === "custom"}
    <div class="row">
      <label class="number">
        <span>Colonnes</span>
        <input
          type="number"
          min={NOTCH_CUSTOM_LIMITS.columns.min}
          max={NOTCH_CUSTOM_LIMITS.columns.max}
          value={notchGrid.columns}
          onchange={(event) => changeNotchGrid("columns", event.currentTarget.valueAsNumber)}
        />
      </label>
      <label class="number">
        <span>Lignes</span>
        <input
          type="number"
          min={NOTCH_CUSTOM_LIMITS.rows.min}
          max={NOTCH_CUSTOM_LIMITS.rows.max}
          value={notchGrid.rows}
          onchange={(event) => changeNotchGrid("rows", event.currentTarget.valueAsNumber)}
        />
      </label>
    </div>
  {/if}
  <div class="row">
    <GridPreview shape={band} label="Encoche en haut ou en bas" />
    <GridPreview shape={notchShape(band, true)} label="Encoche à gauche ou à droite" />
    <span class="hint">
      {band.columns} × {band.rows} cases en haut ou en bas, sur deux colonnes sur les côtés
    </span>
  </div>
  <NotchPreview compact />
  <Toggle
    label="Ancrer en lâchant la fenêtre contre un bord"
    checked={settings.config.window.dockOnDrag ?? true}
    onchange={(enabled) => updateSettings((config) => (config.window.dockOnDrag = enabled))}
  />
  <p class="hint">
    Ancrée, la fenêtre devient une petite encoche au bord de l'écran, toujours visible. Passez la
    souris dessus pour voir vos tuiles ; le bouton Détacher remet la fenêtre normale.
  </p>

  <h3>Démarrage</h3>
  <Toggle
    label="Lancer à l'ouverture de la session"
    checked={autostart ?? false}
    disabled={autostart === null}
    onchange={changeAutostart}
  />
  <p class="hint">
    L'application démarre alors dans la zone de notification, sans ouvrir la fenêtre.
  </p>
  {#if autostartError}<p class="hint" role="alert">{autostartError}</p>{/if}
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

  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.5rem 0;
  }

  select,
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0;
  }

  .number {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .number input {
    width: 4rem;
    padding: 0.25rem 0.4rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }
</style>
