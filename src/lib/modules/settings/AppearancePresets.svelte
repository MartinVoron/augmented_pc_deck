<!-- Préréglages d'apparence : enregistrer, appliquer, renommer, supprimer, exporter et importer. -->
<script lang="ts">
  import { open, save } from "@tauri-apps/plugin-dialog";
  import { call } from "../../tauri";
  import { sanitizeAppearance, type AppearanceSettings } from "../../appearance";
  import {
    cleanName,
    makePreset,
    MEDIA_FIELDS,
    mediaNames,
    nameTaken,
    parsePresetFile,
    PRESET_NAME_MAX,
    presetFile,
    sanitizePresets,
    uniqueName,
    withMedia,
    type AppearancePreset,
    type MediaCopies,
  } from "../../appearance/presets";
  import { loadBackdrop } from "../../appearance/state.svelte";
  import { logError } from "../../logging";
  import { settings, updateSettings } from "./state.svelte";

  let presets = $derived(sanitizePresets(settings.config?.appearancePresets));
  let current = $derived(sanitizeAppearance(settings.config?.appearance));

  let name = $state("");
  let renamingId = $state<string | undefined>();
  let renameValue = $state("");
  let message = $state("");
  let failed = $state(false);

  /** Affiche un résultat ou une erreur, sans bloquer la suite. */
  function report(text: string, error = false) {
    message = text;
    failed = error;
  }

  /** Copie un fichier (image ou vidéo), lu puis réenregistré : chaque préréglage a le sien. */
  async function copyFile(name: string): Promise<string> {
    const dataUrl = await call("appearance_background_read", { name });
    return call("appearance_background_store", { dataUrl });
  }

  /** Copie chaque fichier des médias donnés ; les champs vides restent vides. */
  async function copyMedia(copies: MediaCopies): Promise<MediaCopies> {
    const result: MediaCopies = {};
    for (const field of MEDIA_FIELDS) {
      const name = copies[field];
      if (name) result[field] = await copyFile(name);
    }
    return result;
  }

  /** Supprime les fichiers copiés des médias donnés. */
  async function removeMedia(copies: MediaCopies) {
    for (const field of MEDIA_FIELDS) await removeCopy(copies[field]);
  }

  /** Supprime une copie d'image ; un échec ne bloque pas l'opération. */
  async function removeCopy(background: string | undefined) {
    if (!background) return;
    try {
      await call("appearance_background_remove", { name: background });
    } catch (e) {
      void logError("préréglages", e);
    }
  }

  function writePresets(next: AppearancePreset[]) {
    return updateSettings((config) => (config.appearancePresets = next));
  }

  /** Enregistre les réglages actuels sous le nom saisi. */
  async function saveCurrent() {
    const label = cleanName(name);
    if (!label) return report("Donnez un nom au préréglage.", true);
    if (nameTaken(presets, label)) return report("Un préréglage porte déjà ce nom.", true);
    const copies = await copyMedia(mediaNames(current));
    const appearance = withMedia(current, copies);
    await writePresets([...presets, makePreset(label, appearance)]);
    name = "";
    report(`Préréglage « ${label} » enregistré.`);
  }

  /** Applique un préréglage : ses réglages remplacent ceux de l'application. */
  async function apply(preset: AppearancePreset) {
    const previous = mediaNames(current);
    const copies = await copyMedia(mediaNames(preset.appearance));
    const next: AppearanceSettings = withMedia(preset.appearance, copies);
    await updateSettings((config) => (config.appearance = next));
    await loadBackdrop(copies.background);
    await removeMedia(previous);
    report(`Préréglage « ${preset.name} » appliqué.`);
  }

  function startRename(preset: AppearancePreset) {
    renamingId = preset.id;
    renameValue = preset.name;
  }

  /** Renomme le préréglage en cours de renommage, si le nouveau nom est libre. */
  async function rename(preset: AppearancePreset) {
    const label = cleanName(renameValue);
    if (!label) return report("Donnez un nom au préréglage.", true);
    if (nameTaken(presets, label, preset.id)) {
      return report("Un préréglage porte déjà ce nom.", true);
    }
    await writePresets(
      presets.map((item) => (item.id === preset.id ? { ...item, name: label } : item)),
    );
    renamingId = undefined;
    report(`Préréglage renommé en « ${label} ».`);
  }

  /** Supprime un préréglage et sa copie d'image. */
  async function remove(preset: AppearancePreset) {
    await writePresets(presets.filter((item) => item.id !== preset.id));
    await removeMedia(mediaNames(preset.appearance));
    report(`Préréglage « ${preset.name} » supprimé.`);
  }

  /** Écrit un préréglage dans un fichier JSON, image de fond comprise. */
  async function exportPreset(preset: AppearancePreset) {
    const path = await save({
      title: "Exporter le préréglage",
      defaultPath: `${preset.name}.json`,
      filters: [{ name: "Préréglage d'apparence", extensions: ["json"] }],
    });
    if (!path) return;
    const media: MediaCopies = {};
    for (const [field, name] of Object.entries(mediaNames(preset.appearance))) {
      media[field as keyof MediaCopies] = await call("appearance_background_read", { name });
    }
    const content = presetFile(preset.name, preset.appearance, media);
    await call("appearance_preset_write", { path, content });
    report(`Préréglage « ${preset.name} » exporté.`);
  }

  /** Ajoute un préréglage lu dans un fichier, sous un nom libre. */
  async function importPreset() {
    const path = await open({
      multiple: false,
      title: "Importer un préréglage",
      filters: [{ name: "Préréglage d'apparence", extensions: ["json"] }],
    });
    if (typeof path !== "string") return;
    const parsed = parsePresetFile(await call("appearance_preset_read", { path }));
    const copies: MediaCopies = {};
    for (const field of MEDIA_FIELDS) {
      const dataUrl = parsed.media[field];
      if (dataUrl) copies[field] = await call("appearance_background_store", { dataUrl });
    }
    const label = uniqueName(presets, parsed.name);
    await writePresets([...presets, makePreset(label, withMedia(parsed.appearance, copies))]);
    report(`Préréglage « ${label} » importé.`);
  }

  /** Lance une opération et affiche son échec au lieu de le laisser sans trace. */
  async function run(operation: () => Promise<unknown>) {
    try {
      await operation();
    } catch (e) {
      report(e instanceof Error ? e.message : String(e), true);
      void logError("préréglages", e);
    }
  }
</script>

{#if settings.config}
  <section class="presets" aria-labelledby="presets-title">
    <h3 id="presets-title">Préréglages</h3>
    <p class="hint">
      Enregistre les réglages des trois sous-pages, image de fond comprise, sous un nom pour les
      réappliquer en un clic.
    </p>

    <form
      class="new"
      onsubmit={(event) => {
        event.preventDefault();
        void run(saveCurrent);
      }}
    >
      <input
        type="text"
        bind:value={name}
        maxlength={PRESET_NAME_MAX}
        placeholder="Nom du préréglage"
        aria-label="Nom du préréglage"
      />
      <button type="submit" class="key" disabled={!cleanName(name)}>
        Enregistrer les réglages actuels
      </button>
      <button type="button" class="key" onclick={() => void run(importPreset)}>Importer…</button>
    </form>

    {#if presets.length === 0}
      <p class="hint">Aucun préréglage enregistré.</p>
    {:else}
      <ul class="list">
        {#each presets as preset (preset.id)}
          <li>
            {#if renamingId === preset.id}
              <form
                class="rename"
                onsubmit={(event) => {
                  event.preventDefault();
                  void run(() => rename(preset));
                }}
              >
                <input
                  type="text"
                  bind:value={renameValue}
                  maxlength={PRESET_NAME_MAX}
                  aria-label="Nouveau nom de {preset.name}"
                />
                <button type="submit" class="key">Valider</button>
                <button type="button" class="key" onclick={() => (renamingId = undefined)}>
                  Annuler
                </button>
              </form>
            {:else}
              <span class="label">{preset.name}</span>
              <span class="actions">
                <button
                  type="button"
                  class="key"
                  aria-label="Appliquer {preset.name}"
                  onclick={() => void run(() => apply(preset))}
                >
                  Appliquer
                </button>
                <button
                  type="button"
                  class="key"
                  aria-label="Renommer {preset.name}"
                  onclick={() => startRename(preset)}
                >
                  Renommer
                </button>
                <button
                  type="button"
                  class="key"
                  aria-label="Exporter {preset.name}"
                  onclick={() => void run(() => exportPreset(preset))}
                >
                  Exporter
                </button>
                <button
                  type="button"
                  class="key"
                  aria-label="Supprimer {preset.name}"
                  onclick={() => void run(() => remove(preset))}
                >
                  Supprimer
                </button>
              </span>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}

    <p class="status" role="status" class:failed>{message}</p>
  </section>
{/if}

<style>
  .presets {
    margin-top: 1.5rem;
    padding-top: 1rem;
    border-top: 1px solid var(--color-border);
  }

  .hint,
  .status {
    font-size: 0.8125rem;
    color: var(--color-text-muted);
  }

  .status.failed {
    color: var(--color-danger);
  }

  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }

  input {
    min-width: 12rem;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    background: transparent;
    color: var(--color-text);
    font: inherit;
  }

  .list {
    list-style: none;
    margin: 0.75rem 0 0;
    padding: 0;
    display: grid;
    gap: 0.5rem;
  }

  li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
    justify-content: space-between;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
</style>
