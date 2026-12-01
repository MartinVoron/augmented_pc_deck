<!--
  Tuile des minuteurs, en trois onglets : comptes à rebours, chronomètre et Pomodoro.
  Les trois vues restent montées pour continuer à suivre leurs minuteurs.
-->
<script lang="ts">
  import { Hourglass, Repeat, Timer } from "@lucide/svelte";
  import type { Component } from "svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import CountdownList from "./CountdownList.svelte";
  import PomodoroView from "./PomodoroView.svelte";
  import StopwatchView from "./StopwatchView.svelte";
  import { selectedTab, selectTab, type TimersTab } from "./tabs.svelte";

  let { tile }: { tile: TileConfig } = $props();

  const TABS: { id: TimersTab; label: string; icon: Component<{ size?: number }> }[] = [
    { id: "countdowns", label: "Minuteurs", icon: Hourglass },
    { id: "stopwatch", label: "Chrono", icon: Timer },
    { id: "pomodoro", label: "Pomodoro", icon: Repeat },
  ];

  let tab = $derived(selectedTab(tile.id));
</script>

<div class="tabs" role="tablist" aria-label="Mode des minuteurs">
  {#each TABS as item (item.id)}
    <button
      type="button"
      role="tab"
      id="{tile.id}-tab-{item.id}"
      aria-selected={tab === item.id}
      aria-controls="{tile.id}-panel-{item.id}"
      title={item.label}
      onclick={() => selectTab(tile.id, item.id)}
    >
      <span class="tab-icon" aria-hidden="true"><item.icon size={13} /></span>
      <span class="tab-label">{item.label}</span>
    </button>
  {/each}
</div>

<div
  role="tabpanel"
  id="{tile.id}-panel-countdowns"
  aria-labelledby="{tile.id}-tab-countdowns"
  hidden={tab !== "countdowns"}
>
  <CountdownList {tile} />
</div>
<div
  role="tabpanel"
  id="{tile.id}-panel-stopwatch"
  aria-labelledby="{tile.id}-tab-stopwatch"
  hidden={tab !== "stopwatch"}
>
  <StopwatchView tileId={tile.id} />
</div>
<div
  role="tabpanel"
  id="{tile.id}-panel-pomodoro"
  aria-labelledby="{tile.id}-tab-pomodoro"
  hidden={tab !== "pomodoro"}
>
  <PomodoroView {tile} />
</div>

<style>
  /* Dans une tuile étroite (1×1), les onglets n'affichent que leur icône :
     le nom reste dans l'infobulle et pour les lecteurs d'écran. */
  .tabs {
    container-type: inline-size;
    display: flex;
    gap: 0.15rem;
    margin-bottom: 0.4rem;
    padding: 0.15rem;
    border-radius: 0.5rem;
    background: var(--groove-bg);
    box-shadow: var(--groove-shadow);
  }

  .tabs button {
    display: inline-flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    min-width: 0;
    padding: 0.1rem 0.2rem;
    overflow: hidden;
    border: 0;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 0.7rem;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }

  .tab-icon {
    display: none;
  }

  @container (max-width: 200px) {
    .tab-icon {
      display: inline-flex;
    }

    .tab-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  /* Rainure creusée, l'onglet choisi ressort comme une touche. */
  .tabs button[aria-selected="true"] {
    background: var(--key-bg);
    box-shadow: var(--key-shadow);
    color: var(--color-accent);
  }
</style>
