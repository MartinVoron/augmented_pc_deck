<!--
  Tuile du lanceur : un bouton par raccourci. Un clic ouvre la cible ;
  si elle n'existe plus, un message clair s'affiche dans la tuile.
-->
<script lang="ts">
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import type { AppError } from "../../tauri";
  import { Plus } from "@lucide/svelte";
  import { onMount } from "svelte";
  import { launch, type Shortcut } from ".";
  import { onFileDrop } from "./files";
  import ShortcutIcon from "./ShortcutIcon.svelte";
  import ShortcutsDialog from "./ShortcutsDialog.svelte";
  import { shortcutFromTarget } from "./shortcuts";
  import { updateShortcuts } from "./state";

  let { tile }: { tile: TileConfig } = $props();
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  let shortcuts = $derived(tile.shortcuts ?? []);
  let error = $state("");
  let errorTimer: ReturnType<typeof setTimeout> | undefined;
  let showDialog = $state(false);
  let root: HTMLElement | undefined = $state();

  // Un fichier déposé sur la tuile depuis le gestionnaire de fichiers devient un raccourci.
  onMount(() =>
    onFileDrop((paths, element) => {
      if (!root || !element || !root.closest(".tile")?.contains(element)) return;
      void updateShortcuts(tile.id, (list) =>
        paths.reduce((acc, path) => [...acc, shortcutFromTarget(acc, path)], list),
      );
    }),
  );

  async function open(shortcut: Shortcut) {
    clearTimeout(errorTimer);
    error = "";
    try {
      await launch(shortcut);
    } catch (e) {
      const { code, message } = e as AppError;
      error = code === "not_found" ? `${message}. Modifiez ou supprimez ce raccourci.` : message;
      errorTimer = setTimeout(() => (error = ""), 8000);
    }
  }
</script>

<div class="launcher" bind:this={root}>
  {#if shortcuts.length === 0}
    <div class="empty">
      <p>Aucun raccourci pour l'instant. Glissez un fichier ici ou :</p>
      <button type="button" class="key small add" onclick={() => (showDialog = true)}>
        <Plus size={14} /> Ajouter un raccourci
      </button>
    </div>
  {:else}
    <ul use:fitItems={(n) => (hidden = n)}>
      {#each shortcuts as shortcut (shortcut.id)}
        <li>
          <button
            type="button"
            class="key shortcut"
            title={shortcut.target}
            onclick={() => open(shortcut)}
          >
            <span class="icon">
              <ShortcutIcon target={shortcut.target} icon={shortcut.icon} size={28} />
            </span>
            <span class="name">{shortcut.name}</span>
          </button>
        </li>
      {/each}
    </ul>
    <HiddenCount count={hidden} />
  {/if}

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</div>

{#if showDialog}
  <ShortcutsDialog tileId={tile.id} onclose={() => (showDialog = false)} />
{/if}

<style>
  .launcher {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
    align-content: start;
    gap: 0.4rem;
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  /* Chaque raccourci est une touche, comme sur un Stream Deck. */
  .shortcut {
    flex-direction: column;
    gap: 0.2rem;
    width: 100%;
    min-height: 0;
    padding: 0.4rem 0.15rem 0.3rem;
  }

  .icon {
    display: inline-flex;
    color: var(--tile-color);
  }

  .name {
    max-width: 100%;
    overflow: hidden;
    font-size: 0.7rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Dans une petite tuile, le bouton passe sur plusieurs lignes au lieu d'être coupé. */
  .empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.35rem;
    max-width: 100%;
  }

  .empty .add {
    max-width: 100%;
    white-space: normal;
    text-align: left;
  }

  /* Tuile étroite : le texte d'aide se cache, le bouton reste. */
  @container tile (max-width: 10rem) {
    .empty p {
      display: none;
    }
  }

  .empty p {
    margin: 0;
  }

  .error {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    margin: 0;
    padding: 0.3rem 0.5rem;
    border-radius: 0.375rem;
    background: var(--color-danger-bg);
    color: var(--color-danger-text);
    font-size: 0.75rem;
    line-height: 1.3;
  }
</style>
