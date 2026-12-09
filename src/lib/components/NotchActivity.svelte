<!--
  Contenu de l'encoche repliée, comme boring.notch : la pochette et le titre du morceau
  en cours, ou le nom et le temps restant du minuteur (ou du chronomètre) qui tourne.
  Au bout, la place du bouton lecture/pause, posé par DockedView (un bouton ne peut pas être
  dans un autre). Sur les bords gauche et droit (encoche debout), seuls les symboles s'affichent.
-->
<script lang="ts">
  import { Music } from "@lucide/svelte";
  import type { Activity } from "../dock/activity.svelte";
  import { formatDuration, remainingMs } from "../modules/timers";
  import { formatStopwatch, stopwatchFor } from "../modules/timers/stopwatch.svelte";

  let { activity, vertical = false }: { activity: NonNullable<Activity>; vertical?: boolean } =
    $props();

  let stopwatch = $derived(activity.kind === "stopwatch" ? stopwatchFor(activity.tileId) : null);
  let now = $state(Date.now());
  $effect(() => {
    if (activity.kind === "music" || stopwatch?.running === false) return;
    const id = setInterval(() => (now = Date.now()), 100);
    return () => clearInterval(id);
  });
</script>

<div
  class="activity"
  class:vertical
  class:countdown={activity.kind !== "music"}
  data-kind={activity.kind}
>
  {#if activity.kind === "music"}
    {#if activity.track.thumbnail}
      <img class="art" src={activity.track.thumbnail} alt="" width="20" height="20" />
    {:else}
      <span class="art placeholder"><Music size={12} /></span>
    {/if}
    {#if !vertical}
      <span class="label" title="{activity.track.title} · {activity.track.artist}">
        {activity.track.title}
      </span>
    {/if}
    <span class="control-slot" aria-hidden="true"></span>
  {:else if activity.kind === "alert"}
    <span class="alert-app">{activity.alert.app}</span>
    {#if !vertical}
      <span class="label" title="{activity.alert.title} {activity.alert.body}">
        {activity.alert.title || activity.alert.body}
      </span>
    {/if}
  {:else if activity.kind === "timer"}
    {#if !vertical}
      <span class="label">{activity.run.name}</span>
    {/if}
    <span class="time" role="timer" aria-label="{activity.run.name} : temps restant">
      {formatDuration(remainingMs(activity.run, activity.run.durationMs, now))}
    </span>
  {:else}
    {#if !vertical}
      <span class="label">Chrono</span>
    {/if}
    <span class="time" role="timer" aria-label="Temps du chronomètre">
      {formatStopwatch(stopwatch?.elapsed(now) ?? 0)}
    </span>
  {/if}
</div>

<style>
  .activity {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    height: 100%;
    padding: 0 var(--notch-inset, 12px);
    color: #f5f5f7;
    font-size: 0.75rem;
  }

  /* Minuteur et chronomètre : le nom et le décompte, centrés ensemble dans l'encoche. */
  .activity.countdown {
    justify-content: center;
  }

  .activity.countdown .label {
    flex: 0 1 auto;
  }

  .activity.vertical {
    flex-direction: column;
    justify-content: space-between;
    padding: var(--notch-inset, 12px) 0;
  }

  .art {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 5px;
    object-fit: cover;
  }

  .placeholder {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #2c2c2e;
    color: #a1a1a6;
  }

  .alert-app {
    font-weight: 600;
    white-space: nowrap;
  }

  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: #a1a1a6;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  /* Place du bouton lecture/pause (22 px), posé par-dessus par DockedView. */
  .control-slot {
    flex-shrink: 0;
    width: 22px;
    height: 22px;
  }

  .time {
    flex-shrink: 0;
    color: #ff9f0a;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .vertical .time {
    font-size: 0.6rem;
  }
</style>
