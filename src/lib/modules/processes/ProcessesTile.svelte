<!--
  Tuile « Processeur et mémoire » : usage du processeur, de la mémoire et des disques,
  rafraîchi toutes les 2 secondes (en pause quand la fenêtre est masquée).
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { formatBytes, getUsage, percent, type Usage } from ".";
  import { poll } from "../../polling";
  import { ListTree } from "@lucide/svelte";
  import ProcessesDialog from "./ProcessesDialog.svelte";
  import UsageBar from "./UsageBar.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";

  // Comme toutes les tuiles, elle reçoit sa configuration, mais n'en a pas besoin.
  // eslint-disable-next-line no-empty-pattern
  let {}: { tile?: TileConfig } = $props();

  /** Intervalle de rafraîchissement, en millisecondes. */
  const REFRESH_MS = 2000;

  let usage = $state<Usage | null>(null);
  let error = $state("");
  let showList = $state(false);

  onMount(() =>
    poll(async () => {
      try {
        usage = await getUsage();
        error = "";
      } catch (e) {
        error = (e as Error).message;
      }
    }, REFRESH_MS),
  );
</script>

<div class="processes">
  {#if usage}
    <div class="usage">
      <UsageBar label="Processeur" value={usage.cpu} detail="{Math.round(usage.cpu)} %" />
      <UsageBar
        label="Mémoire"
        value={percent(usage.memoryUsed, usage.memoryTotal)}
        detail="{formatBytes(usage.memoryUsed)} / {formatBytes(usage.memoryTotal)}"
      />
      {#each usage.disks as disk (disk.name)}
        <UsageBar
          label="Disque {disk.name}"
          value={percent(disk.used, disk.total)}
          detail="{formatBytes(disk.used)} / {formatBytes(disk.total)}"
        />
      {/each}
    </div>
  {:else if error}
    <p class="error" role="alert">{error}</p>
  {:else}
    <p class="loading">Mesure en cours…</p>
  {/if}

  <button type="button" class="list" onclick={() => (showList = true)}>
    <ListTree size={14} /> Voir les processus
  </button>
</div>

{#if showList}
  <ProcessesDialog onclose={() => (showList = false)} />
{/if}

<style>
  /* Le bouton reste toujours visible en bas ; seules les mesures défilent
     quand il y a beaucoup de disques. */
  .processes {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    height: 100%;
  }

  .usage {
    flex: 0 1 auto;
    min-height: 0;
    overflow-y: auto;
    display: grid;
    grid-template-columns: auto minmax(2rem, 1fr) auto;
    align-items: center;
    gap: 0.2rem 0.5rem;
    font-size: 0.75rem;
    line-height: 1.25;
  }

  p {
    margin: 0;
  }

  .error {
    color: var(--color-danger-text);
  }

  .list {
    display: inline-flex;
    flex: none;
    align-self: flex-start;
    align-items: center;
    gap: 0.3rem;
    margin-top: auto;
    padding: 0.1rem 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 0.75rem;
    line-height: 1.2;
    cursor: pointer;
  }

  .list:hover {
    background: var(--color-bg);
    color: var(--color-text);
  }
</style>
