<!--
  Tuile « Cours » : prix et variation du jour de quelques valeurs et cryptos. Rafraîchie
  toutes les 5 minutes (en pause quand la fenêtre est masquée). Les symboles se choisissent
  en mode édition (BTC, ETH, AAPL, MSFT par défaut).
-->
<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";
  import { DEFAULT_SYMBOLS, fetchQuotes, formatChange, formatPrice, REFRESH_MS, trend } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { fitItems } from "../../actions/fitItems";
  import { createFeed } from "../../feed.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let look = $derived(tileLook(tile.size));

  let symbols = $derived(tile.symbols ?? DEFAULT_SYMBOLS);

  // Recharge tout de suite quand la liste de symboles change.
  const feed = createFeed(
    () => fetchQuotes(symbols),
    () => REFRESH_MS,
    () => symbols.join(","),
  );

  let quotes = $derived(feed.data);
</script>

<div class="bourse" data-size={look}>
  {#if !quotes && feed.error}
    <p class="error" role="alert">{feed.error}</p>
  {:else if !quotes}
    <p class="hint">Chargement…</p>
  {:else}
    <ul class="quotes" aria-label="Cours" use:fitItems>
      {#each quotes as quote (quote.symbol)}
        <li class:failed={quote.error !== null}>
          <span class="symbol" title={quote.name || quote.symbol}>{quote.symbol}</span>
          {#if quote.error}
            <span class="error" title={quote.error}>Indisponible</span>
          {:else}
            <span class="values">
              <span class="price digits">{formatPrice(quote.price, quote.currency)}</span>
              <span class="change {trend(quote.changePercent)} digits">
                {formatChange(quote.changePercent)}
              </span>
            </span>
          {/if}
        </li>
      {/each}
    </ul>

    <footer>
      <span class="muted">Yahoo Finance</span>
      <button
        type="button"
        class="icon-button"
        class:spinning={feed.loading}
        aria-label="Actualiser les cours"
        disabled={feed.loading}
        onclick={() => void feed.refresh()}
      >
        <RefreshCw size={13} />
      </button>
    </footer>
    {#if feed.error}<p class="error" role="alert">{feed.error}</p>{/if}
  {/if}
</div>

<style>
  .bourse {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    height: 100%;
    min-height: 0;
    font-size: 0.8rem;
  }

  .quotes {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.25rem;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  .quotes li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.5rem;
  }

  .values {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    min-width: 0;
  }

  .symbol {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .price {
    color: var(--color-text);
    white-space: nowrap;
  }

  .change {
    font-weight: 600;
  }

  .change.up {
    color: var(--color-success-text);
  }

  .change.down {
    color: var(--color-danger-text);
  }

  .change.flat {
    color: var(--color-text-muted);
  }

  .digits {
    font-variant-numeric: tabular-nums;
  }

  .muted {
    color: var(--color-text-muted);
  }

  .failed .symbol {
    color: var(--color-text-muted);
  }

  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    color: var(--color-text-muted);
  }

  .icon-button {
    display: inline-flex;
    padding: 0.2rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .icon-button:hover:not(:disabled) {
    background: var(--color-surface-hover);
    color: var(--color-text);
  }

  .spinning :global(svg) {
    animation: spin 1s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
  }

  .error {
    margin: 0;
    color: var(--color-danger-text);
  }
</style>
