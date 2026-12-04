<!--
  Tuile « GitHub » : PR à relire, mes PR ouvertes, issues assignées et notifications
  non lues. Rafraîchie toutes les quelques minutes (réglable dans les paramètres),
  en pause quand la fenêtre est masquée. Un clic ouvre l'élément dans le navigateur.
  En 1×1, seuls les compteurs s'affichent : un clic ouvre la page GitHub de la liste.
-->
<script lang="ts">
  import { ExternalLink, RefreshCw } from "@lucide/svelte";
  import {
    clampRefreshMinutes,
    getGithubActivity,
    reasonLabel,
    SECTIONS,
    type SectionKey,
  } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { CELLS_PER_UNIT, tileLook, tileSpan } from "../../grid/types";
  import { openInBrowser } from "../../browser";
  import ConnectPrompt from "../../components/ConnectPrompt.svelte";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import { createFeed } from "../../feed.svelte";
  import { timeAgo } from "../../timeAgo";
  import { settings } from "../settings/state.svelte";

  let { tile }: { tile: TileConfig } = $props();
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  /** Pages de GitHub qui montrent chaque liste en entier. */
  const PAGES: Record<SectionKey, string> = {
    reviewRequests: "https://github.com/pulls/review-requested",
    myPullRequests: "https://github.com/pulls",
    assignedIssues: "https://github.com/issues/assigned",
    notifications: "https://github.com/notifications",
  };

  let current = $state<SectionKey>("reviewRequests");
  /** Erreur d'ouverture dans le navigateur, effacée à la réussite suivante du flux. */
  let openError = $state("");

  const feed = createFeed(
    getGithubActivity,
    () => clampRefreshMinutes(settings.config?.github?.refreshMinutes) * 60_000,
  );

  let activity = $derived(feed.data);
  /**
   * Une seule ligne de cases : la liste n'aurait pas la place. Les compteurs ouvrent
   * alors chaque liste sur GitHub, et le pied de page garde ses boutons.
   */
  /** Une seule ligne de cases (moins de deux anciennes lignes). */
  let compact = $derived(tileSpan(tile.size).rows < 2 * CELLS_PER_UNIT);
  let section = $derived(activity?.[current]);
  let error = $derived(feed.error || openError);

  $effect(() => {
    void feed.updatedAt;
    openError = "";
  });

  function open(url: string) {
    openInBrowser(url).catch((e: Error) => (openError = e.message));
  }

  function choose(key: SectionKey) {
    if (compact) open(PAGES[key]);
    else current = key;
  }
</script>

<div class="github" data-size={tileLook(tile.size)}>
  {#if feed.status === "disconnected"}
    <ConnectPrompt service="GitHub" section="github" />
  {:else if !activity && error}
    <p class="error" role="alert">{error}</p>
  {:else if !activity}
    <p class="hint">Chargement…</p>
  {:else}
    <div class="counters" role="group" aria-label="Listes GitHub">
      {#each SECTIONS as item (item.key)}
        {@const s = activity[item.key]}
        <button
          type="button"
          class="key counter"
          class:active={!compact && item.key === current}
          class:attention={s.total > 0 && item.key !== "myPullRequests"}
          aria-pressed={compact ? undefined : item.key === current}
          title={s.error ?? item.label}
          aria-label="{item.label} : {s.error ? 'erreur' : s.total}"
          onclick={() => choose(item.key)}
        >
          <span class="count digits">{s.error ? "!" : s.total}</span>
          <span class="label">{item.short}</span>
        </button>
      {/each}
    </div>

    {#if !compact && section}
      {#if section.error}
        <p class="error" role="alert">{section.error}</p>
      {:else if section.items.length === 0}
        <p class="hint">Rien en attente.</p>
      {:else}
        <ul use:fitItems={(n) => (hidden = n)}>
          {#each section.items as item (item.url + item.title)}
            <li>
              <button type="button" class="item" onclick={() => open(item.url)}>
                <span class="title">{item.title}</span>
                <span class="meta">
                  {item.repo}{item.number ? `#${item.number}` : ""}
                  {#if item.reason}· {reasonLabel(item.reason)}{/if}
                  · {timeAgo(item.updatedAt, feed.now)}
                </span>
              </button>
            </li>
          {/each}
        </ul>
        <HiddenCount count={hidden} />
      {/if}
    {/if}

    <footer>
      {#if error}
        <span class="stale" title={error}>Hors ligne</span>
      {:else if feed.updatedAt}
        <span class="updated">Mis à jour {timeAgo(feed.updatedAt, feed.now)}</span>
      {/if}
      <span class="tools">
        <button
          type="button"
          class="icon-button"
          aria-label="Ouvrir sur GitHub"
          onclick={() => open(PAGES[current])}
        >
          <ExternalLink size={13} />
        </button>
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
      </span>
    </footer>
  {/if}
</div>

<style>
  .github {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    height: 100%;
    min-height: 0;
    font-size: 0.8rem;
  }

  .counters {
    display: grid;
    min-height: 0;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.3rem;
  }

  [data-size="1x1"] .counters {
    flex: 1;
    grid-template-columns: repeat(2, 1fr);
    grid-auto-rows: minmax(0, 1fr);
    gap: 0.2rem;
  }

  [data-size="1x1"] .counter {
    gap: 0;
    padding: 0.1rem;
  }

  [data-size="1x1"] .count {
    font-size: 1.15rem;
  }

  /* 1×1 : le pied de page ne garde que ses boutons, à droite. */
  [data-size="1x1"] footer {
    justify-content: flex-end;
  }

  [data-size="1x1"] .updated,
  [data-size="1x1"] .stale {
    display: none;
  }

  /* Tuile très basse (en-tête affiché) : les compteurs perdent leur nom
     (il reste dans l'infobulle) pour laisser la place aux boutons. */
  @container tile (max-height: 100px) {
    [data-size="1x1"] .label {
      display: none;
    }
  }

  /* Compteurs en touches : celui de la liste affichée reste enfoncé (aria-pressed). */
  .counter {
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
    min-height: 0;
    padding: 0.35rem 0.2rem;
    color: var(--color-text-muted);
    font-size: inherit;
  }

  .count {
    color: var(--color-text);
    font-size: 1.5rem;
  }

  .attention .count {
    color: var(--tile-color);
  }

  .label {
    max-width: 100%;
    overflow: hidden;
    font-size: 0.7rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ul {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.15rem;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  .item {
    display: flex;
    flex-direction: column;
    width: 100%;
    padding: 0.25rem 0.35rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .item:hover {
    background: var(--color-surface-hover);
  }

  .title,
  .meta {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    color: var(--color-text-muted);
    font-size: 0.7rem;
  }

  footer {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
    color: var(--color-text-muted);
    font-size: 0.7rem;
  }

  .tools {
    display: flex;
    gap: 0.15rem;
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

  .stale {
    color: var(--color-warning);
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
