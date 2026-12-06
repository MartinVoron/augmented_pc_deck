<!--
  Tuile « Agenda » : rendez-vous du jour, à venir seulement. Le premier est mis en
  avant (heure en gros chiffres). Rafraîchie toutes les cinq minutes, en pause quand la
  fenêtre est masquée. Un clic ouvre le rendez-vous dans Google Agenda. En 1×1, seul le
  prochain rendez-vous s'affiche.
-->
<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";
  import { getToday, isUpcoming, REFRESH_MS, startTime, type CalendarEvent } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { openInBrowser } from "../../browser";
  import ConnectPrompt from "../../components/ConnectPrompt.svelte";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import { createFeed } from "../../feed.svelte";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);
  /** Erreur d'ouverture dans le navigateur, effacée à la réussite suivante du flux. */
  let openError = $state("");

  let compact = $derived(look === "1x1");

  const feed = createFeed(
    () => getToday(),
    () => REFRESH_MS,
  );

  let agenda = $derived(feed.data);
  let error = $derived(feed.error || openError);
  /** Rendez-vous pas encore terminés, dans l'ordre de l'agenda. */
  let upcoming = $derived(
    agenda ? agenda.events.filter((event) => isUpcoming(event, feed.now)) : [],
  );
  /** Le prochain rendez-vous horaire est mis en avant ; une journée entière seulement à défaut. */
  let next = $derived(upcoming.find((event) => !event.allDay) ?? upcoming[0]);

  $effect(() => {
    void feed.updatedAt;
    openError = "";
  });

  function clock(event: CalendarEvent): string {
    const time = startTime(event);
    if (time === null) return "Journée";
    return new Date(time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  function open(url: string) {
    if (!url) return;
    openInBrowser(url).catch((e: Error) => (openError = e.message));
  }
</script>

<div class="agenda" data-size={look}>
  {#if feed.status === "disconnected"}
    <ConnectPrompt service="Google Agenda" section="calendar" />
  {:else if !agenda && error}
    <p class="error" role="alert">{error}</p>
  {:else if !agenda}
    <p class="hint">Chargement…</p>
  {:else}
    <header>
      <span class="count" title={agenda.email}>
        <strong class="digits">{upcoming.length}</strong>
        <span>à venir</span>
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

    {#if compact}
      {#if next}
        <button type="button" class="next" onclick={() => open(next.url)}>
          <span class="clock digits">{clock(next)}</span>
          <span class="title">{next.title}</span>
        </button>
      {:else}
        <p class="hint">Plus de rendez-vous aujourd'hui.</p>
      {/if}
    {:else if upcoming.length === 0}
      <p class="hint">Plus de rendez-vous aujourd'hui.</p>
    {:else}
      <ul use:fitItems={(n) => (hidden = n)}>
        {#each upcoming as event (event.id)}
          <li>
            <button
              type="button"
              class="event"
              class:next={event.id === next?.id}
              onclick={() => open(event.url)}
            >
              <span class="clock digits">{clock(event)}</span>
              <span class="title">{event.title}</span>
            </button>
          </li>
        {/each}
      </ul>
      <HiddenCount count={hidden} />
    {/if}
  {/if}
</div>

<style>
  .agenda {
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

  [data-size="1x1"] header {
    flex: 1;
    justify-content: center;
  }

  [data-size="1x1"] .icon-button {
    position: absolute;
    top: 0;
    right: 0;
  }

  ul {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.1rem;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  .event,
  .next {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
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

  .event:hover,
  .next:hover {
    background: var(--color-surface-hover);
  }

  .event.next .clock,
  .next .clock {
    color: var(--tile-color);
  }

  .clock {
    flex: none;
    min-width: 2.6rem;
    color: var(--color-text-muted);
    font-weight: 600;
  }

  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
