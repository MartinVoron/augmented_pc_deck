<!--
  Tuile « Fenêtres » : range la dernière fenêtre active hors du tableau de bord sur une
  moitié ou un quart de l'écran. Windows seulement : sous Linux, la tuile l'indique.
-->
<script lang="ts">
  import type { TileConfig } from "../../grid/defaultLayout";
  import { SNAP_LABELS, snapWindow, type SnapPosition } from ".";

  /** Disposition 3 × 3 : les quarts dans les coins, les moitiés au milieu des bords. */
  const CELLS: (SnapPosition | null)[] = [
    "topLeft",
    "top",
    "topRight",
    "left",
    null,
    "right",
    "bottomLeft",
    "bottom",
    "bottomRight",
  ];

  /** Zone en surbrillance dans le pictogramme de chaque bouton : x, y, largeur, hauteur. */
  const AREAS: Record<SnapPosition, [number, number, number, number]> = {
    left: [0, 0, 5, 8],
    right: [5, 0, 5, 8],
    top: [0, 0, 10, 4],
    bottom: [0, 4, 10, 4],
    topLeft: [0, 0, 5, 4],
    topRight: [5, 0, 5, 4],
    bottomLeft: [0, 4, 5, 4],
    bottomRight: [5, 4, 5, 4],
  };

  let { tile }: { tile: TileConfig } = $props();

  let error = $state("");

  async function snap(position: SnapPosition) {
    try {
      await snapWindow(position);
      error = "";
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="fenetres" data-size={tile.size}>
  <div class="grid" role="group" aria-label="Rangement de la fenêtre active">
    {#each CELLS as cell, index (index)}
      {#if cell}
        {@const [x, y, w, h] = AREAS[cell]}
        <button
          type="button"
          class="key snap"
          aria-label={SNAP_LABELS[cell]}
          title={SNAP_LABELS[cell]}
          onclick={() => snap(cell)}
        >
          <svg viewBox="0 0 10 8" aria-hidden="true" focusable="false">
            <rect class="screen" x="0.5" y="0.5" width="9" height="7" rx="1" />
            <rect class="area" {x} {y} width={w} height={h} rx="0.5" />
          </svg>
        </button>
      {:else}
        <span class="center" aria-hidden="true"></span>
      {/if}
    {/each}
  </div>
  {#if error}
    <p class="message" role="alert">{error}</p>
  {/if}
</div>

<style>
  .fenetres {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    gap: 0.35rem;
    height: 100%;
    min-height: 0;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 0.35rem;
    min-height: 0;
  }

  .snap {
    display: grid;
    place-items: center;
    padding: 0.3rem;
    min-width: 0;
    min-height: 0;
  }

  .snap svg {
    width: 100%;
    height: 100%;
    max-height: 2.4rem;
  }

  .screen {
    fill: none;
    stroke: currentColor;
    stroke-width: 0.8;
    opacity: 0.6;
  }

  .area {
    fill: var(--color-accent);
  }

  .center {
    display: block;
  }

  .message {
    margin: 0;
    font-size: 0.8rem;
    color: var(--color-danger-text);
  }
</style>
