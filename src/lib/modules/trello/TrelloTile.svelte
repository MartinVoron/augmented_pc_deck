<!--
  Tuile « Tickets assignés » : nombre de cartes Trello assignées et les plus récentes
  (nom, tableau, échéance). Rafraîchie à intervalle réglable, en pause quand la fenêtre
  est masquée. Un clic ouvre la carte dans Trello. En 1×1, seul le nombre s'affiche.
-->
<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";
  import { clampRefreshMinutes, getCards } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { openInBrowser } from "../../browser";
  import ConnectPrompt from "../../components/ConnectPrompt.svelte";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import { createFeed } from "../../feed.svelte";
  import { settings } from "../settings/state.svelte";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  /** Erreur d'ouverture dans le navigateur, effacée à la réussite suivante du flux. */
  let openError = $state("");

  let compact = $derived(look === "1x1");

  const feed = createFeed(
    () => getCards(),
    () => clampRefreshMinutes(settings.config?.trello?.refreshMinutes) * 60_000,
  );

  let cards = $derived(feed.data);
  let error = $derived(feed.error || openError);

  $effect(() => {
    void feed.updatedAt;
    openError = "";
  });

  function open(url: string) {
    openInBrowser(url).catch((e: Error) => (openError = e.message));
  }

  /** Date courte de l'échéance, avec un signal si elle est dépassée. */
  function due(iso: string): { label: string; late: boolean } {
    const date = new Date(iso);
    return {
      label: date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }),
      late: date.getTime() < feed.now,
    };
  }
</script>

<div class="trello" data-size={look}>
  {#if feed.status === "disconnected"}
    <ConnectPrompt service="Trello" section="trello" />
  {:else if !cards && error}
    <p class="error" role="alert">{error}</p>
  {:else if !cards}
    <p class="hint">Chargement…</p>
  {:else}
    <header>
      <span class="count" class:attention={cards.total > 0}>
        <strong class="digits">{cards.total}</strong>
        <span>{cards.total > 1 ? "tickets" : "ticket"}</span>
      </span>
      <!-- Toujours là : dans une tuile étroite, il passe dans le coin. -->
      <button
        type="button"
        class="icon-button"
        class:spinning={feed.loading}
        aria-label="Actualiser"
        disabled={feed.loading}
        onclick={() => void feed.refresh()}
      >
        <RefreshCw size={13} />
      </button>
    </header>

    {#if error}
      <p class="error" role="alert">{error}</p>
    {/if}

    {#if !compact}
      {#if cards.cards.length === 0}
        <p class="hint">Aucun ticket assigné.</p>
      {:else}
        <ul use:fitItems={(n) => (hidden = n)}>
          {#each cards.cards as card (card.url)}
            <li>
              <button type="button" class="card" onclick={() => open(card.url)}>
                <span class="name" data-sensible>{card.name}</span>
                <span class="meta">
                  <span data-sensible>{card.board}</span>
                  {#if card.due}
                    {@const d = due(card.due)}
                    <span class="due" class:late={d.late}>{d.label}</span>
                  {/if}
                </span>
              </button>
            </li>
          {/each}
        </ul>
        <HiddenCount count={hidden} />
      {/if}
    {/if}
  {/if}
</div>

<style>
  .trello {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    height: 100%;
    min-height: 0;
    font-size: 0.8rem;
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .count {
    display: flex;
    align-items: baseline;
    gap: 0.3rem;
    color: var(--color-text-muted);
  }

  .count strong {
    color: var(--color-text);
    font-size: 1.8rem;
  }

  .count.attention strong {
    color: var(--tile-color);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  .card {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 0.3rem 0.4rem;
    border: none;
    border-radius: 0.4rem;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .card:hover {
    background: var(--color-surface-hover);
  }

  .name {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .meta {
    display: flex;
    gap: 0.5rem;
    color: var(--color-text-muted);
    font-size: 0.75rem;
  }

  .due.late {
    color: var(--color-danger);
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
  }

  .error {
    margin: 0;
    color: var(--color-danger);
  }
</style>
