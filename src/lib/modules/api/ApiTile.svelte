<!--
  Tuile « API personnalisée » : la donnée JSON choisie, en grand, rafraîchie toutes
  les 5 minutes. Les adresses et les chemins se règlent en mode édition.
-->
<script lang="ts">
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { createFeed } from "../../feed.svelte";
  import { displayName, fetchApi, formatValue, REFRESH_MS, valueAt } from ".";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));
  let url = $derived(tile.apiUrl ?? "");
  let path = $derived(tile.apiPath ?? "");

  const feed = createFeed<unknown>(
    () => (url ? fetchApi(url) : Promise.resolve(undefined)),
    () => REFRESH_MS,
    () => url,
  );

  let name = $derived(displayName(url, tile.apiLabel));
  let value = $derived(feed.data === null ? undefined : valueAt(feed.data, path));
</script>

<div class="api" data-size={look}>
  {#if !url}
    <p class="hint">Aucune adresse. Ajoutez-la avec « API… » en mode édition.</p>
  {:else if feed.data === null && feed.error}
    <p class="error" role="alert">{feed.error}</p>
  {:else if feed.data === null}
    <p class="hint">Chargement…</p>
  {:else}
    <span class="label">{name}</span>
    {#if value === undefined}
      <p class="error" role="alert">Chemin introuvable : {path || "(racine)"}</p>
    {:else}
      <span class="value">{formatValue(value)}</span>
    {/if}
    {#if feed.error}<span class="error" role="alert">{feed.error}</span>{/if}
  {/if}
</div>

<style>
  .api {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.2rem;
    height: 100%;
    min-width: 0;
  }

  .label {
    color: var(--color-text-muted);
    font-size: 0.8rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .value {
    font-size: 2rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
    overflow-wrap: anywhere;
  }

  .api[data-size="1x1"] .value {
    font-size: 1.4rem;
  }

  .hint {
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .error {
    color: var(--color-danger);
    font-size: 0.8rem;
  }
</style>
