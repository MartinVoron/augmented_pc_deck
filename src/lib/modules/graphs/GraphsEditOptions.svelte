<!--
  Options d'une tuile Graphiques en mode édition : choisir les mesures affichées.
  Au moins une mesure reste cochée.
-->
<script lang="ts">
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateTile } from "../../grid/state";
  import { GRAPH_METRIC_LABELS, GRAPH_METRICS, type GraphMetric } from ".";

  let { tile }: { tile: TileConfig } = $props();

  let shown = $derived(tile.metrics ?? [...GRAPH_METRICS]);

  function toggle(metric: GraphMetric, checked: boolean) {
    const next = GRAPH_METRICS.filter((m) => (m === metric ? checked : shown.includes(m)));
    void updateTile(tile.id, (t) => (t.metrics = next));
  }
</script>

<fieldset class="options">
  <legend>Mesures affichées</legend>
  {#each GRAPH_METRICS as metric (metric)}
    <label class="option">
      <input
        type="checkbox"
        checked={shown.includes(metric)}
        disabled={shown.length === 1 && shown.includes(metric)}
        onchange={(event) => toggle(metric, event.currentTarget.checked)}
      />
      {GRAPH_METRIC_LABELS[metric]}
    </label>
  {/each}
</fieldset>

<style>
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
    margin: 0;
    padding: 0;
    border: none;
    font-size: 0.75rem;
  }

  legend {
    float: left;
    width: 100%;
    padding: 0;
    margin-bottom: 0.1rem;
  }

  .option {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
</style>
