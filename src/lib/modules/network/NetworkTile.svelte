<!--
  Tuile « Réseau » : débit de réception et d'émission (chaque seconde) et latence vers
  une adresse fixe (toutes les 5 secondes). Chaque courbe garde la dernière minute.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { poll } from "../../polling";
  import type { TileConfig } from "../../grid/defaultLayout";
  import GraphMetric from "../graphs/GraphMetric.svelte";
  import {
    formatLatency,
    formatRate,
    getLatency,
    getNetworkTotals,
    LATENCY_FULL_SCALE_MS,
    rateBetween,
    scaleLatency,
    scaleToPeak,
    type NetworkTotals,
  } from ".";

  // Comme toutes les tuiles, elle reçoit sa configuration, mais n'en a pas besoin.
  // eslint-disable-next-line no-empty-pattern
  let {}: { tile?: TileConfig } = $props();

  const RATE_REFRESH_MS = 1000;
  const LATENCY_REFRESH_MS = 5000;
  /** Nombre de mesures gardées pour chaque courbe (une par seconde). */
  const CAPACITY = 60;
  /** La latence n'est mesurée que toutes les 5 secondes : 12 points couvrent une minute. */
  const LATENCY_CAPACITY = 12;
  /** Adresse mesurée, affichée dans l'infobulle. */
  const TARGET = "1.1.1.1 (port 443)";

  let download = $state<number | null>(null);
  let upload = $state<number | null>(null);
  let latency = $state<number | null>(null);
  let latencyKnown = $state(false);
  let downloadHistory = $state<number[]>([]);
  let uploadHistory = $state<number[]>([]);
  let latencyHistory = $state<number[]>([]);
  let error = $state("");

  /** Compteurs de la mesure précédente : pas besoin de les afficher, donc pas réactifs. */
  let previous: { totals: NetworkTotals; at: number } | null = null;

  function recordRates(totals: NetworkTotals) {
    const now = performance.now();
    if (previous) {
      const seconds = (now - previous.at) / 1000;
      download = rateBetween(previous.totals.received, totals.received, seconds);
      upload = rateBetween(previous.totals.transmitted, totals.transmitted, seconds);
      if (download !== null && upload !== null) {
        downloadHistory = [...downloadHistory, download].slice(-CAPACITY);
        uploadHistory = [...uploadHistory, upload].slice(-CAPACITY);
      }
    }
    previous = { totals, at: now };
  }

  onMount(() => {
    const stopRates = poll(async () => {
      try {
        recordRates(await getNetworkTotals());
        error = "";
      } catch (e) {
        error = (e as Error).message;
      }
    }, RATE_REFRESH_MS);

    const stopLatency = poll(async () => {
      try {
        latency = await getLatency();
        latencyKnown = true;
        if (latency !== null)
          latencyHistory = [...latencyHistory, latency].slice(-LATENCY_CAPACITY);
      } catch (e) {
        error = (e as Error).message;
      }
    }, LATENCY_REFRESH_MS);

    return () => {
      stopRates();
      stopLatency();
    };
  });
</script>

{#if error}
  <p class="error" role="alert">{error}</p>
{:else}
  <div class="network">
    <GraphMetric
      label="Latence"
      value={latency === null ? null : Math.min(100, (latency / LATENCY_FULL_SCALE_MS) * 100)}
      valueText={latencyKnown ? formatLatency(latency) : "—"}
      history={scaleLatency(latencyHistory)}
      title="Connexion TCP vers {TARGET}"
    />
    <GraphMetric
      label="Réception"
      value={null}
      valueText={formatRate(download)}
      history={scaleToPeak(downloadHistory)}
      title="Débit de réception (courbe relative au plus haut de la minute)"
    />
    <GraphMetric
      label="Émission"
      value={null}
      valueText={formatRate(upload)}
      history={scaleToPeak(uploadHistory)}
      title="Débit d'émission (courbe relative au plus haut de la minute)"
    />
  </div>
{/if}

<style>
  .network {
    display: grid;
    grid-template-rows: repeat(3, minmax(0, 1fr));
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
