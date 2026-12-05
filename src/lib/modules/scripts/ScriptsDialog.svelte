<!--
  Fenêtre de gestion des scripts d'une tuile : ajouter, modifier et supprimer.
  La commande est lancée telle quelle, sans shell : rien n'est interprété.
-->
<script lang="ts">
  import { Pencil, Plus, Trash2, Undo2 } from "@lucide/svelte";
  import Dialog from "../../components/Dialog.svelte";
  import { findTile } from "../../grid/state";
  import { settings } from "../settings/state.svelte";
  import type { Script } from ".";
  import { newScriptId, removeScript, saveScript, updateScripts } from "./scripts";

  let { tileId, onclose }: { tileId: string; onclose: () => void } = $props();

  let tile = $derived(findTile(settings.config, tileId));
  let scripts = $derived(tile?.scripts ?? []);

  /** Script en cours de modification (nouveau ou existant). */
  let draft = $state<Script | null>(null);
  let error = $state("");
  let canSave = $derived(draft !== null && draft.name.trim() !== "" && draft.command.trim() !== "");

  function startNew() {
    error = "";
    draft = { id: newScriptId(scripts), name: "", command: "", args: "" };
  }

  function edit(script: Script) {
    error = "";
    draft = { ...script, args: script.args ?? "" };
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!draft || !canSave) return;
    const script = draft;
    void updateScripts(tileId, (list) => saveScript(list, script));
    draft = null;
  }
</script>

<Dialog title="Scripts de « {tile?.title ?? 'Scripts'} »" {onclose} width="32rem">
  {#if draft}
    <form onsubmit={submit}>
      <h3>{scripts.some((s) => s.id === draft?.id) ? "Modifier le script" : "Nouveau script"}</h3>
      <label>
        Nom
        <input type="text" bind:value={draft.name} required />
      </label>
      <label>
        Commande
        <input
          type="text"
          bind:value={draft.command}
          placeholder="C:\Scripts\sauvegarde.bat ou git"
          required
        />
      </label>
      <label>
        Arguments
        <input type="text" bind:value={draft.args} placeholder="--complet" />
      </label>
      <p class="hint">
        La commande est lancée directement, sans shell. Une commande sans chemin est cherchée dans
        le PATH.
      </p>
      <div class="actions">
        <button type="button" class="key small" onclick={() => (draft = null)}>
          <Undo2 size={14} /> Annuler
        </button>
        <button type="submit" class="key small primary" disabled={!canSave}>Enregistrer</button>
      </div>
    </form>
  {:else}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <ul>
      {#each scripts as script (script.id)}
        <li>
          <span class="name">{script.name}</span>
          <span class="command">{script.command}</span>
          <button
            type="button"
            class="key small round"
            aria-label={`Modifier ${script.name}`}
            onclick={() => edit(script)}
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            class="key small round danger"
            aria-label={`Supprimer ${script.name}`}
            onclick={() => void updateScripts(tileId, (list) => removeScript(list, script.id))}
          >
            <Trash2 size={14} />
          </button>
        </li>
      {:else}
        <li class="empty">Aucun script.</li>
      {/each}
    </ul>
    <button type="button" class="key small add" onclick={startNew}>
      <Plus size={14} /> Ajouter un script
    </button>
  {/if}
</Dialog>

<style>
  form,
  ul {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  h3 {
    margin: 0;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    font-size: 0.85rem;
  }

  input {
    padding: 0.4rem 0.5rem;
  }

  ul {
    margin: 0 0 0.6rem;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: 1fr 2fr auto auto;
    align-items: center;
    gap: 0.5rem;
  }

  .command {
    overflow: hidden;
    opacity: 0.7;
    font-size: 0.8rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hint {
    margin: 0;
    opacity: 0.7;
    font-size: 0.8rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .error {
    margin: 0;
    color: var(--danger, #ff453a);
    font-size: 0.8rem;
  }

  .empty {
    opacity: 0.7;
  }
</style>
