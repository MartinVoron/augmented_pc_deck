<!--
  Tuile « Flux RSS » : derniers titres de chaque flux, du plus récent au plus ancien.
  Rafraîchie toutes les 15 minutes (en pause quand la fenêtre est masquée). Un clic
  ouvre l'article dans le navigateur. En 1×1, seul le plus récent s'affiche. Les
  adresses se choisissent en mode édition.
-->
<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";
  import { fetchFeeds, headlines, REFRESH_MS, type Feed, type Headline } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { isWebAddress, openInBrowser } from "../../browser";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import { createFeed } from "../../feed.svelte";
  import { timeAgo } from "../../timeAgo";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);
  /** Erreur d'ouverture dans le navigateur, effacée à la réussite suivante du flux. */
  let openError = $state("");

  let urls = $derived(tile.feeds ?? []);

  const feed = createFeed<Feed[]>(
    () => (urls.length > 0 ? fetchFeeds(urls) : Promise.resolve([])),
    () => REFRESH_MS,
    () => urls.join("\n"),
  );

  let failed = $derived((feed.data ?? []).filter((f) => f.error));
  let articles = $derived(headlines(feed.data ?? []));
  let rows = $derived(look === "1x1" ? articles.slice(0, 1) : articles);
  let error = $derived(feed.error || openError);

  $effect(() => {
    void feed.updatedAt;
    openError = "";
  });

  function open(link: string) {
    openInBrowser(link).catch((e: Error) => (openError = e.message));
  }
</script>

{#snippet line(item: Headline)}
  <span class="line">
    <span class="site">{item.site}</span>
    {#if Number.isFinite(item.time)}
      <span class="time">{timeAgo(item.time, feed.now)}</span>
    {/if}
  </span>
  <span class="title">{item.title}</span>
{/snippet}

<div class="rss" data-size={look}>
  {#if urls.length === 0}
    <p class="hint">Aucun flux. Ajoutez des adresses avec « Flux… » en mode édition.</p>
  {:else if !feed.data && error}
    <p class="error" role="alert">{error}</p>
  {:else if !feed.data}
    <p class="hint">Chargement…</p>
  {:else}
    {#if failed.length === 0 && articles.length === 0}
      <p class="hint">Aucun article pour le moment.</p>
    {:else}
      <ul use:fitItems={(n) => (hidden = n)}>
        {#each rows as item (item.key)}
          <li>
            {#if isWebAddress(item.link)}
              <button type="button" class="headline" onclick={() => open(item.link)}>
                {@render line(item)}
              </button>
            {:else}
              <span class="headline">{@render line(item)}</span>
            {/if}
          </li>
        {/each}
        {#each failed as broken (broken.url)}
          <li class="failed">
            <span class="site">{broken.title}</span>
            <span class="error">{broken.error}</span>
          </li>
        {/each}
      </ul>
      <HiddenCount count={hidden} />
    {/if}
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <footer>
      <button
        type="button"
        class="icon-button"
        class:spinning={feed.loading}
        aria-label="Actualiser les flux"
        disabled={feed.loading}
        onclick={() => void feed.refresh()}
      >
        <RefreshCw size={13} />
      </button>
    </footer>
  {/if}
</div>

<style>
  .rss {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    height: 100%;
    min-height: 0;
    font-size: 0.8rem;
  }

  ul {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.2rem;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  li {
    min-width: 0;
  }

  .headline {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 0.25rem 0.35rem;
    border-radius: 6px;
    color: inherit;
    text-align: left;
  }

  button.headline:hover {
    background: color-mix(in srgb, var(--color-text) 8%, transparent);
  }

  .line {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    color: var(--color-text-muted);
    font-size: 0.72rem;
  }

  .site,
  .time {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .title {
    overflow: hidden;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .failed {
    display: flex;
    flex-direction: column;
    padding: 0.25rem 0.35rem;
  }

  .error {
    color: var(--color-danger);
    font-size: 0.75rem;
  }

  .hint {
    color: var(--color-text-muted);
  }

  footer {
    display: flex;
    justify-content: flex-end;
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
</style>
