<!--
  Grille de tuiles. Le nombre de cases en largeur s'adapte à la largeur de la fenêtre,
  sauf si `columns` le fixe (panneau de la fenêtre ancrée) ; les tuiles se placent
  dans le premier trou libre (grid-auto-flow: dense).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { autoColumns } from "../grid/sizes";
  import { tileMetrics } from "../grid/windowGrid.svelte";

  let { children, columns }: { children: Snippet; columns?: number } = $props();

  let width = $state(0);
  let tracks = $derived.by(() => {
    if (columns) return columns;
    const { unit, gap } = tileMetrics();
    return autoColumns(width, unit, gap);
  });
</script>

<div
  class="grid"
  bind:clientWidth={width}
  style:grid-template-columns={columns
    ? `repeat(${columns}, var(--cell-unit))`
    : `repeat(${tracks}, minmax(0, 1fr))`}
>
  {@render children()}
</div>

<style>
  .grid {
    display: grid;
    grid-auto-rows: var(--cell-unit);
    grid-auto-flow: dense;
    gap: var(--tile-gap);
    padding: var(--tile-gap);
  }

  .grid > :global(*) {
    min-width: 0;
  }
</style>
