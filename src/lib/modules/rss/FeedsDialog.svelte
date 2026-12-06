<!--
  Adresses des flux d'une tuile : une par ligne, en https uniquement.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import Dialog from "../../components/Dialog.svelte";
  import { findTile, updateTile } from "../../grid/state";
  import { settings } from "../settings/state.svelte";
  import { MAX_FEEDS, parseFeedList } from ".";

  let { tileId, onclose }: { tileId: string; onclose: () => void } = $props();

  let tile = $derived(findTile(settings.config, tileId));
  // Valeur de départ seulement : la saisie ne doit pas être écrasée par la config.
  let text = $state(untrack(() => (tile?.feeds ?? []).join("\n")));
  let error = $state("");

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const { urls, rejected } = parseFeedList(text);
    if (rejected.length > 0) {
      error = `Adresses refusées (il faut https://) : ${rejected.join(", ")}`;
      return;
    }
    await updateTile(tileId, (t) => (t.feeds = urls));
    onclose();
  }
</script>

<Dialog title="Flux RSS" {onclose}>
  <form onsubmit={save}>
    <p class="hint">
      Une adresse par ligne, en <code>https://</code> (RSS ou Atom). {MAX_FEEDS} flux au plus.
    </p>
    <textarea
      aria-label="Adresses des flux"
      rows="6"
      placeholder="https://exemple.fr/rss"
      bind:value={text}></textarea>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="actions">
      <button type="submit" class="key primary">Enregistrer</button>
    </div>
  </form>
</Dialog>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .hint {
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  textarea {
    width: 100%;
    resize: vertical;
    font: inherit;
    font-size: 0.85rem;
  }

  .error {
    color: var(--color-danger);
    font-size: 0.8rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
