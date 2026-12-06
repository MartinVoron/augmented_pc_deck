<!--
  Tuile Temps par projet : ajouter, renommer, supprimer des projets et lancer le suivi
  d'un seul à la fois. Chaque changement est enregistré tout de suite dans la configuration.
-->
<script lang="ts">
  import { Pencil, Pause, Play, Plus, Trash2 } from "@lucide/svelte";
  import { tick } from "svelte";
  import {
    addProject,
    formatTotal,
    removeProject,
    renameProject,
    startTracking,
    stopTracking,
    totalMs,
  } from ".";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateSuivi } from "./state";

  let { tile }: { tile: TileConfig } = $props();
  /** Projets qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  let projects = $derived(tile.projects ?? []);
  let tracking = $derived(tile.tracking ?? null);

  /** Heure courante, rafraîchie chaque seconde pendant un suivi. */
  let now = $state(Date.now());
  $effect(() => {
    if (!tracking) return;
    now = Date.now();
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });

  let newName = $state("");
  let editingId = $state<string | null>(null);
  let editName = $state("");

  function toggle(id: string) {
    const at = Date.now();
    void updateSuivi(tile.id, (state) =>
      state.tracking?.projectId === id ? stopTracking(state, at) : startTracking(state, id, at),
    );
  }

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    const name = newName;
    newName = "";
    void updateSuivi(tile.id, (state) => ({
      ...state,
      projects: addProject(state.projects, name),
    }));
  }

  async function startEdit(id: string, name: string) {
    editingId = id;
    editName = name;
    await tick();
    document.getElementById(`${tile.id}-edit`)?.focus();
  }

  function finishEdit() {
    if (editingId === null) return;
    const id = editingId;
    const name = editName;
    editingId = null;
    void updateSuivi(tile.id, (state) => ({
      ...state,
      projects: renameProject(state.projects, id, name),
    }));
  }

  let totalAll = $derived(projects.reduce((sum, p) => sum + totalMs(p, tracking, now), 0));
</script>

<div class="suivi">
  <div class="toolbar">
    <span class="count">
      {#if projects.length === 0}Aucun projet{:else}Total : {formatTotal(totalAll)}{/if}
    </span>
  </div>

  <ul use:fitItems={(n) => (hidden = n)}>
    {#each projects as project (project.id)}
      {@const running = tracking?.projectId === project.id}
      <li data-running={running || undefined}>
        <button
          type="button"
          class="icon"
          aria-label="{running ? 'Arrêter' : 'Démarrer'} {project.name}"
          aria-pressed={running}
          onclick={() => toggle(project.id)}
        >
          {#if running}<Pause size={12} />{:else}<Play size={12} />{/if}
        </button>
        {#if editingId === project.id}
          <input
            id="{tile.id}-edit"
            class="edit"
            aria-label="Nom du projet"
            bind:value={editName}
            onblur={finishEdit}
            onkeydown={(event) => {
              if (event.key === "Enter") finishEdit();
              if (event.key === "Escape") editingId = null;
            }}
          />
        {:else}
          <span
            class="name"
            role="presentation"
            ondblclick={() => startEdit(project.id, project.name)}
          >
            {project.name}
          </span>
          <span class="total">{formatTotal(totalMs(project, tracking, now))}</span>
          <span class="actions">
            <button
              type="button"
              class="icon"
              aria-label="Renommer {project.name}"
              onclick={() => startEdit(project.id, project.name)}
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              class="icon danger"
              aria-label="Supprimer {project.name}"
              onclick={() => void updateSuivi(tile.id, (state) => removeProject(state, project.id))}
            >
              <Trash2 size={12} />
            </button>
          </span>
        {/if}
      </li>
    {/each}
  </ul>
  <HiddenCount count={hidden} />

  <form onsubmit={add}>
    <input bind:value={newName} placeholder="Nouveau projet…" aria-label="Nouveau projet" />
    <button type="submit" class="icon" aria-label="Ajouter le projet" disabled={!newName.trim()}>
      <Plus size={14} />
    </button>
  </form>
</div>

<style>
  .suivi {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    height: 100%;
  }

  .toolbar {
    display: flex;
    flex: none;
    align-items: center;
    font-size: 0.72rem;
  }

  .count {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ul {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 1.6rem;
    padding: 0 0.25rem;
    border-radius: 0.375rem;
    color: var(--color-text);
  }

  li:hover,
  li:focus-within {
    background: var(--color-bg);
  }

  li[data-running] .total {
    color: var(--color-success);
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .total {
    flex: none;
    font-variant-numeric: tabular-nums;
    font-size: 0.78rem;
  }

  .actions {
    display: none;
    flex: none;
    gap: 0.1rem;
  }

  li:hover .actions,
  li:focus-within .actions {
    display: flex;
  }

  .icon {
    display: inline-flex;
    padding: 0.2rem;
    border: 0;
    border-radius: 0.3rem;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .icon:hover:not(:disabled),
  .icon[aria-pressed="true"] {
    background: var(--color-surface-hover);
    color: var(--color-text);
  }

  .icon.danger:hover:not(:disabled) {
    color: var(--color-danger);
  }

  .icon:disabled {
    opacity: 0.3;
    cursor: default;
  }

  form {
    display: flex;
    flex: none;
    gap: 0.25rem;
    margin-top: auto;
  }

  form input,
  .edit {
    flex: 1;
    min-width: 0;
    padding: 0.2rem 0.4rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
    font-size: 0.8rem;
  }
</style>
