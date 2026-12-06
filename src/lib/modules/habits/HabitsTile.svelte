<!--
  Tuile des habitudes : une case par routine pour aujourd'hui, avec la série en cours.
  Chaque changement est enregistré tout de suite dans la configuration.
-->
<script lang="ts">
  import { Flame, Pencil, Plus, Trash2 } from "@lucide/svelte";
  import { onMount, tick } from "svelte";
  import { addHabit, dayKey, removeHabit, renameHabit, streak, toggleHabit } from ".";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateHabits } from "./state";

  let { tile }: { tile: TileConfig } = $props();

  /** Habitudes qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  let habits = $derived(tile.habits ?? []);
  /** Jour courant : il se met à jour toutes les minutes, même si le tableau de bord reste ouvert. */
  let today = $state(dayKey());

  onMount(() => {
    const timer = setInterval(() => (today = dayKey()), 60_000);
    return () => clearInterval(timer);
  });
  let doneCount = $derived(habits.filter((h) => h.days.includes(today)).length);

  let newName = $state("");
  let editingId = $state<string | null>(null);
  let editName = $state("");

  function save(change: (list: typeof habits) => typeof habits) {
    void updateHabits(tile.id, change);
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
    save((list) => renameHabit(list, id, name));
  }

  function add(event: SubmitEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    save((list) => addHabit(list, newName));
    newName = "";
  }
</script>

<div class="habits">
  <p class="count">Aujourd'hui : {doneCount} sur {habits.length}</p>

  <ul use:fitItems={(n) => (hidden = n)}>
    {#each habits as habit (habit.id)}
      {@const current = streak(habit.days, today)}
      <li>
        <input
          type="checkbox"
          checked={habit.days.includes(today)}
          aria-label="Faite aujourd'hui : {habit.name}"
          onchange={() => save((list) => toggleHabit(list, habit.id, today))}
        />
        {#if editingId === habit.id}
          <input
            id="{tile.id}-edit"
            class="edit"
            aria-label="Nom de l'habitude"
            bind:value={editName}
            onblur={finishEdit}
            onkeydown={(event) => {
              if (event.key === "Enter") finishEdit();
              if (event.key === "Escape") editingId = null;
            }}
          />
        {:else}
          <span class="name" role="presentation" ondblclick={() => startEdit(habit.id, habit.name)}>
            {habit.name}
          </span>
          <span class="streak" title="Série en cours : {current} jour{current > 1 ? 's' : ''}">
            <Flame size={12} />{current}
          </span>
          <span class="actions">
            <button
              type="button"
              class="icon"
              aria-label="Modifier {habit.name}"
              onclick={() => startEdit(habit.id, habit.name)}
            >
              <Pencil size={12} />
            </button>
            <button
              type="button"
              class="icon danger"
              aria-label="Supprimer {habit.name}"
              onclick={() => save((list) => removeHabit(list, habit.id))}
            >
              <Trash2 size={12} />
            </button>
          </span>
        {/if}
      </li>
    {/each}
  </ul>
  <HiddenCount count={hidden} />

  {#if habits.length === 0}
    <p class="empty">Aucune habitude pour l'instant.</p>
  {/if}

  <form onsubmit={add}>
    <input bind:value={newName} placeholder="Nouvelle habitude…" aria-label="Nouvelle habitude" />
    <button type="submit" class="icon" aria-label="Ajouter l'habitude" disabled={!newName.trim()}>
      <Plus size={14} />
    </button>
  </form>
</div>

<style>
  .habits {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    height: 100%;
  }

  .count {
    margin: 0;
    font-size: 0.72rem;
    color: var(--color-text-muted);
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

  input[type="checkbox"] {
    flex: none;
  }

  .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .streak {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 0.15rem;
    font-size: 0.75rem;
    color: var(--color-warning);
    font-variant-numeric: tabular-nums;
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

  .icon:hover:not(:disabled) {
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

  .empty {
    margin: 0;
    font-size: 0.8rem;
  }
</style>
