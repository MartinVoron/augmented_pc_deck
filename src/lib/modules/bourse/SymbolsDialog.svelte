<!--
  Symboles suivis par une tuile Cours : une valeur ou une crypto par ligne (ou séparées par
  des virgules), par exemple AAPL, MSFT, BTC-USD.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import Dialog from "../../components/Dialog.svelte";
  import { findTile, updateTile } from "../../grid/state";
  import { settings } from "../settings/state.svelte";
  import { DEFAULT_SYMBOLS, MAX_SYMBOLS, parseSymbolList } from ".";

  let { tileId, onclose }: { tileId: string; onclose: () => void } = $props();

  let tile = $derived(findTile(settings.config, tileId));
  // Valeur de départ seulement : la saisie ne doit pas être écrasée par la config.
  let text = $state(untrack(() => (tile?.symbols ?? DEFAULT_SYMBOLS).join("\n")));
  let error = $state("");

  async function save(event: SubmitEvent) {
    event.preventDefault();
    const { symbols, rejected, truncated } = parseSymbolList(text);
    if (rejected.length > 0) {
      error = `Symboles refusés : ${rejected.join(", ")}`;
      return;
    }
    if (truncated) {
      error = `Il ne peut y avoir que ${MAX_SYMBOLS} symboles : retirez-en quelques-uns.`;
      return;
    }
    if (symbols.length === 0) {
      error = "Indiquez au moins un symbole.";
      return;
    }
    await updateTile(tileId, (t) => (t.symbols = symbols));
    onclose();
  }
</script>

<Dialog title="Cours suivis" {onclose}>
  <form onsubmit={save}>
    <p class="hint">
      Un symbole par ligne, par exemple <code>AAPL</code>, <code>MSFT</code> ou
      <code>BTC-USD</code> pour le bitcoin. {MAX_SYMBOLS} symboles au plus.
    </p>
    <textarea aria-label="Symboles suivis" rows="6" placeholder="AAPL&#10;BTC-USD" bind:value={text}
    ></textarea>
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
