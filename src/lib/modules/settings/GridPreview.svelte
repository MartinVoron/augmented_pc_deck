<!-- Aperçu d'un format de taille : la grille de cases, en petit. -->
<script lang="ts">
  import type { GridShape } from "../../grid/sizes";

  let { shape, label }: { shape: GridShape; label: string } = $props();
</script>

<div
  class="preview"
  role="img"
  aria-label="{label} : {shape.columns} × {shape.rows} cases"
  style:grid-template-columns="repeat({shape.columns}, 1fr)"
>
  {#each { length: shape.columns * shape.rows }, i (i)}
    <span></span>
  {/each}
</div>

<style>
  .preview {
    display: inline-grid;
    grid-auto-rows: 10px;
    gap: 3px;
    padding: 5px;
    border-radius: 6px;
    background: var(--groove-bg);
    box-shadow: var(--groove-shadow);
  }

  span {
    width: 10px;
    border-radius: 2px;
    background: var(--color-accent);
    opacity: 0.6;
  }
</style>
