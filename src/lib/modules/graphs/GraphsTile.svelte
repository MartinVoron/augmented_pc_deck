<!--
  Tuile « Graphiques système » : courbes en temps réel de la mémoire, du processeur,
  du GPU et du disque le plus chargé. Mesure chaque seconde (en pause quand la fenêtre
  est masquée).
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { getUsage, percent, type DiskUsage, type Usage } from "../processes";
  import { GRAPH_METRIC_LABELS, GRAPH_METRICS, getGpuUsage, pushSample, type GpuUsage } from ".";
  import { poll } from "../../polling";
  import type { TileConfig } from "../../grid/defaultLayout";
  import GraphMetric from "./GraphMetric.svelte";

  let { tile }: { tile: TileConfig } = $props();

  /** Mesures choisies pour cette tuile, dans l'ordre d'affichage. */
  let shown = $derived(tile.metrics ?? [...GRAPH_METRICS]);
  /** Une colonne pour une seule mesure, sinon deux. */
  let columns = $derived(shown.length === 1 ? 1 : 2);
  let rows = $derived(Math.ceil(shown.length / 2));

  /** Intervalle de rafraîchissement, en millisecondes. */
  const REFRESH_MS = 1000;
  /** Nombre de mesures gardées pour chaque courbe. */
  const CAPACITY = 60;

  interface History {
    cpu: number[];
    memory: number[];
    gpu: number[];
    disk: number[];
  }

  let usage = $state<Usage | null>(null);
  let gpu = $state<GpuUsage | null>(null);
  let history = $state<History>({ cpu: [], memory: [], gpu: [], disk: [] });
  let error = $state("");

  /** Disque le plus rempli, celui dont la courbe est affichée. */
  let busiest = $derived(
    usage?.disks.reduce<DiskUsage | null>(
      (best, disk) =>
        !best || percent(disk.used, disk.total) > percent(best.used, best.total) ? disk : best,
      null,
    ) ?? null,
  );
  let memoryPercent = $derived(usage ? percent(usage.memoryUsed, usage.memoryTotal) : null);
  let diskPercent = $derived(busiest ? percent(busiest.used, busiest.total) : null);

  function record(next: Usage, gpuNext: GpuUsage | null) {
    const busiestNext = next.disks.reduce<number | null>(
      (max, disk) => Math.max(max ?? 0, percent(disk.used, disk.total)),
      null,
    );
    history = {
      cpu: pushSample(history.cpu, next.cpu, CAPACITY),
      memory: pushSample(history.memory, percent(next.memoryUsed, next.memoryTotal), CAPACITY),
      gpu:
        gpuNext === null || gpuNext.usage === null
          ? history.gpu
          : pushSample(history.gpu, gpuNext.usage, CAPACITY),
      disk: busiestNext === null ? history.disk : pushSample(history.disk, busiestNext, CAPACITY),
    };
  }

  onMount(() =>
    poll(async () => {
      try {
        const [nextUsage, nextGpu] = await Promise.all([getUsage(), getGpuUsage()]);
        usage = nextUsage;
        gpu = nextGpu;
        record(nextUsage, nextGpu);
        error = "";
      } catch (e) {
        error = (e as Error).message;
      }
    }, REFRESH_MS),
  );
</script>

{#if usage}
  <div class="graphs" style:--columns={columns} style:--rows={rows}>
    {#each shown as metric (metric)}
      {#if metric === "cpu"}
        <GraphMetric label={GRAPH_METRIC_LABELS.cpu} value={usage.cpu} history={history.cpu} />
      {:else if metric === "memory"}
        <GraphMetric
          label={GRAPH_METRIC_LABELS.memory}
          value={memoryPercent}
          history={history.memory}
          title="{Math.round(usage.memoryUsed / 1024 ** 3)} Go sur {Math.round(
            usage.memoryTotal / 1024 ** 3,
          )} Go"
        />
      {:else if metric === "gpu"}
        {#if gpu && gpu.usage !== null}
          <GraphMetric label="GPU" value={gpu.usage} history={history.gpu} title={gpu.name} />
        {:else}
          <GraphMetric
            label="GPU"
            value={null}
            history={[]}
            valueText="Indisponible"
            title="Aucun GPU NVIDIA lisible (nvidia-smi)"
          />
        {/if}
      {:else}
        <GraphMetric
          label={busiest ? `Disque ${busiest.name}` : "Disque"}
          value={diskPercent}
          history={history.disk}
        />
      {/if}
    {/each}
  </div>
{:else if error}
  <p class="error" role="alert">{error}</p>
{:else}
  <p class="loading">Mesure en cours…</p>
{/if}

<style>
  .graphs {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
    gap: 0.4rem;
    height: 100%;
    min-height: 0;
  }

  p {
    margin: 0;
    font-size: 0.75rem;
  }

  .error {
    color: var(--color-danger-text);
  }
</style>
