<!--
  Tuile « Processeur et mémoire » : usage du processeur, de la mémoire et des disques,
  rafraîchi toutes les 2 secondes (en pause quand la fenêtre est masquée).
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { formatBytes, getUsage, percent, type Usage } from ".";
  import { fitItems } from "../../actions/fitItems";
  import { poll } from "../../polling";
  import { ListTree } from "@lucide/svelte";
  import ProcessesDialog from "./ProcessesDialog.svelte";
  import UsageBar from "./UsageBar.svelte";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";

  // Comme toutes les tuiles, elle reçoit sa configuration, mais n'en a pas besoin.
  // eslint-disable-next-line no-empty-pattern
  let {}: { tile?: TileConfig } = $props();

  /** Intervalle de rafraîchissement, en millisecondes. */
  const REFRESH_MS = 2000;

  let usage = $state<Usage | null>(null);
  let error = $state("");
  let showList = $state(false);
  /** Nombre de mesures qui ne tiennent pas dans la tuile (action fitItems). */
  let hidden = $state(0);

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
    <div class="usage" use:fitItems={(n) => (hidden = n)}>
      <UsageBar label="Processeur" value={usage.cpu} detail="{Math.round(usage.cpu)} %" />
      <UsageBar
        label="Mémoire"
        value={percent(usage.memoryUsed, usage.memoryTotal)}
        detail="{formatBytes(usage.memoryUsed)} / {formatBytes(usage.memoryTotal)}"
        short={formatBytes(usage.memoryUsed)}
      />
      {#each usage.disks as disk (disk.name)}
        <UsageBar
          label="Disque {disk.name}"
          value={percent(disk.used, disk.total)}
          detail="{formatBytes(disk.used)} / {formatBytes(disk.total)}"
          short={formatBytes(disk.used)}
        />
      {/each}
    </div>
  {:else if error}
    <p class="error" role="alert">{error}</p>
  {:else}
    <p class="loading">Mesure en cours…</p>
  {/if}

  <HiddenCount count={hidden} />

  <button type="button" class="key small list" onclick={() => (showList = true)}>
    <ListTree size={14} /> Voir les processus
  </button>
</div>

{#if showList}
  <ProcessesDialog onclose={() => (showList = false)} />
{/if}

<style>
  /* Le bouton reste toujours visible en bas ; les disques qui ne tiennent pas
     sont cachés (une tuile ne défile jamais). */
  .processes {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    height: 100%;
  }

  .usage {
    flex: 0 1 auto;
    min-height: 0;
    overflow: hidden;
    display: grid;
    grid-template-columns: auto minmax(2rem, 1fr) auto;
    align-items: center;
    gap: 0.2rem 0.5rem;
    font-size: 0.75rem;
    line-height: 1.25;
  }

  /* Tuile étroite : valeurs courtes et espaces réduits, la grille tient dans la tuile. */
  @container tile (max-width: 240px) {
    .usage {
      grid-template-columns: auto minmax(0, 1fr) auto;
      column-gap: 0.35rem;
    }
  }

  p {
    margin: 0;
  }

  .error {
    color: var(--color-danger-text);
  }

  .list {
    flex: none;
    align-self: flex-start;
    margin-top: auto;
    white-space: nowrap;
  }

  /* Sur une tuile étroite, l'icône cède la place au texte pour tenir sur une ligne. */
  @container tile (max-width: 10rem) {
    .list :global(svg) {
      display: none;
    }
  }
</style>
