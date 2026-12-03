<!--
  Chronomètre avec tours. Le dernier tour est affiché en premier.
-->
<script lang="ts">
  import { Flag, Pause, Play, RotateCcw } from "@lucide/svelte";
  import { fitItems } from "../../actions/fitItems";
  import { formatStopwatch, lapDuration, stopwatchFor } from "./stopwatch.svelte";

  let { tileId }: { tileId: string } = $props();

  let stopwatch = $derived(stopwatchFor(tileId));
  let now = $state(Date.now());

  $effect(() => {
    if (!stopwatch.running) return;
    now = Date.now();
    const interval = setInterval(() => (now = Date.now()), 100);
    return () => clearInterval(interval);
  });

  let elapsed = $derived(stopwatch.elapsed(now));
</script>

<div class="stopwatch">
  <span class="time digits" role="timer" aria-label="Temps du chronomètre">
    {formatStopwatch(elapsed)}
  </span>
  <span class="buttons">
    {#if stopwatch.running}
      <button
        class="key small"
        type="button"
        title="Pause"
        onclick={() => stopwatch.pause(Date.now())}
      >
        <Pause size={14} /> <span class="label">Pause</span>
      </button>
      <button
        class="key small"
        type="button"
        title="Tour"
        onclick={() => stopwatch.lap(Date.now())}
      >
        <Flag size={14} /> <span class="label">Tour</span>
      </button>
    {:else}
      <button
        type="button"
        class="key small start"
        title={elapsed > 0 ? "Reprendre" : "Démarrer"}
        onclick={() => stopwatch.start(Date.now())}
      >
        <Play size={14} />
        <span class="label">{elapsed > 0 ? "Reprendre" : "Démarrer"}</span>
      </button>
      {#if elapsed > 0}
        <button
          class="key small"
          type="button"
          title="Remettre à zéro"
          onclick={() => stopwatch.reset()}
        >
          <RotateCcw size={14} /> <span class="label">Remettre à zéro</span>
        </button>
      {/if}
    {/if}
  </span>

  {#if stopwatch.laps.length > 0}
    <ol aria-label="Tours" use:fitItems>
      {#each stopwatch.laps.map((total, i) => ({ total, i })).reverse() as { total, i } (i)}
        <li>
          <span>Tour {i + 1}</span>
          <span class="lap">{formatStopwatch(lapDuration(stopwatch.laps, i))}</span>
          <span class="total">{formatStopwatch(total)}</span>
        </li>
      {/each}
    </ol>
  {/if}
</div>

<style>
  .stopwatch {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    height: 100%;
  }

  .time {
    color: var(--color-text);
    font-size: 2rem;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  /* Démarrer : l'icône Lecture suffit, sans voyant d'accent (.key.primary) qui doublait
     le symbole et restait seul dans les tuiles étroites. */
  .start {
    color: var(--color-accent);
  }

  /* Tuile étroite : les boutons n'affichent que leur icône (le nom reste pour les
     lecteurs d'écran et dans l'infobulle), et tiennent sur une ligne. */
  @container tile (max-width: 150px) {
    .buttons > .key.small {
      min-width: 1.75rem;
      padding-inline: 0;
    }

    .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  /* Tuile très basse : le temps et les boutons rétrécissent pour tenir. */
  @container tile (max-height: 100px) {
    .stopwatch {
      gap: 0.2rem;
    }

    .time {
      font-size: 1.4rem;
      line-height: 1.1;
    }

    .buttons > .key.small {
      min-height: 1.5rem;
      padding-block: 0;
    }
  }

  ol {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 0.75rem;
    font-variant-numeric: tabular-nums;
  }

  li {
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 0.6rem;
    padding: 0.1rem 0;
    border-top: 1px solid var(--color-border);
  }

  .lap {
    color: var(--color-text);
  }
</style>
