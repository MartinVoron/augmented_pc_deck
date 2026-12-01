<!--
  Actions sur la page affichée, en mode édition : la renommer, la déplacer dans le
  rail et la supprimer. Chaque changement est enregistré tout de suite.
  Les pages elles-mêmes et l'ajout d'une page sont dans le rail (Rail.svelte).
-->
<script lang="ts">
  import {
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    Check,
    Pencil,
    Trash2,
    X,
  } from "@lucide/svelte";
  import { tick } from "svelte";
  import type { PageConfig } from "../grid/defaultLayout";
  import { pageToShow, sanitizePages } from "../grid/layout";
  import { MAX_PAGE_NAME, movePage, removePage, renamePage } from "../grid/pages";
  import { settings, updateSettings } from "../modules/settings/state.svelte";

  let {
    currentId,
    vertical = true,
    onselect,
  }: {
    currentId: string;
    /** Rail vertical : on déplace la page vers le haut ou le bas plutôt qu'à gauche ou à droite. */
    vertical?: boolean;
    onselect: (id: string) => void;
  } = $props();

  let pages = $derived(sanitizePages(settings.config?.layout.pages));
  let current = $derived(pageToShow(pages, currentId));
  let index = $derived(pages.indexOf(current));
  let deleteDetail = $derived(
    current.tiles.length === 0
      ? ""
      : current.tiles.length === 1
        ? " et sa tuile"
        : ` et ses ${current.tiles.length} tuiles`,
  );
  let before = $derived(vertical ? "vers le haut" : "à gauche");
  let after = $derived(vertical ? "vers le bas" : "à droite");

  let renaming = $state(false);
  let draftName = $state("");
  let confirmingDelete = $state(false);

  // Changer de page annule les actions en cours.
  $effect(() => {
    void currentId;
    renaming = false;
    confirmingDelete = false;
  });

  function save(next: PageConfig[]) {
    void updateSettings((config) => (config.layout.pages = next));
  }

  async function startRename() {
    draftName = current.name;
    renaming = true;
    await tick();
    document.getElementById("page-name")?.focus();
  }

  function finishRename(event?: SubmitEvent) {
    event?.preventDefault();
    if (renaming) save(renamePage(pages, current.id, draftName));
    renaming = false;
  }

  function remove() {
    const next = removePage(pages, current.id);
    confirmingDelete = false;
    save(next);
    onselect(next[Math.max(0, index - 1)].id);
  }
</script>

<div class="actions" role="toolbar" aria-label="Page {current.name}">
  {#if renaming}
    <form onsubmit={finishRename}>
      <input
        id="page-name"
        aria-label="Nom de la page"
        maxlength={MAX_PAGE_NAME}
        bind:value={draftName}
        onkeydown={(event) => event.key === "Escape" && (renaming = false)}
      />
      <button type="submit" class="icon-button" aria-label="Valider le nom">
        <Check size={14} />
      </button>
      <button
        type="button"
        class="icon-button"
        aria-label="Annuler"
        onclick={() => (renaming = false)}
      >
        <X size={14} />
      </button>
    </form>
  {:else if confirmingDelete}
    <span class="warning">
      Supprimer « {current.name} »{deleteDetail} ?
    </span>
    <button type="button" onclick={() => (confirmingDelete = false)}>Annuler</button>
    <button type="button" class="danger" onclick={remove}>Supprimer</button>
  {:else}
    <span class="name">{current.name}</span>
    <button
      type="button"
      class="icon-button"
      aria-label="Renommer la page {current.name}"
      onclick={startRename}
    >
      <Pencil size={14} />
    </button>
    <button
      type="button"
      class="icon-button"
      aria-label="Déplacer la page {current.name} {before}"
      disabled={index === 0}
      onclick={() => save(movePage(pages, current.id, -1))}
    >
      {#if vertical}<ArrowUp size={14} />{:else}<ArrowLeft size={14} />{/if}
    </button>
    <button
      type="button"
      class="icon-button"
      aria-label="Déplacer la page {current.name} {after}"
      disabled={index === pages.length - 1}
      onclick={() => save(movePage(pages, current.id, 1))}
    >
      {#if vertical}<ArrowDown size={14} />{:else}<ArrowRight size={14} />{/if}
    </button>
    <button
      type="button"
      class="icon-button danger"
      aria-label="Supprimer la page {current.name}"
      disabled={pages.length <= 1 || current.home}
      title={current.home
        ? "L'écran d'accueil ne peut pas être supprimé"
        : pages.length <= 1
          ? "Il faut garder au moins une page"
          : undefined}
      onclick={() => (confirmingDelete = true)}
    >
      <Trash2 size={14} />
    </button>
  {/if}
</div>

<style>
  .actions {
    flex-wrap: wrap;
    padding: var(--tile-gap) var(--tile-gap) 0;
  }

  .name {
    margin-right: 0.25rem;
    color: var(--color-text);
    font-weight: 600;
  }

  .actions,
  form {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.875rem;
  }

  input {
    width: 12rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .actions > button:not(.icon-button) {
    padding: 0.25rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .actions > button.danger:not(.icon-button) {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .icon-button {
    display: inline-flex;
    padding: 0.25rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .icon-button:hover:not(:disabled) {
    color: var(--color-text);
    background: var(--color-surface);
  }

  .icon-button.danger:hover:not(:disabled) {
    color: var(--color-danger);
  }

  .icon-button:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .warning {
    color: var(--color-text-muted);
  }
</style>
