<!--
  Tableau de bord : la grille de tuiles d'une page enregistrée dans la configuration.
  En mode édition, on peut ajouter, supprimer, déplacer (glisser-déposer ou flèches)
  et redimensionner les tuiles. Chaque changement est enregistré tout de suite.
-->
<script lang="ts">
  import { ArrowLeft, ArrowRight, Plus, Trash2 } from "@lucide/svelte";
  import type { TileConfig } from "../grid/defaultLayout";
  import {
    addTile,
    allTiles,
    moveTile,
    pageToShow,
    removeTile,
    resizeTile,
    sanitizePages,
    TILE_SIZES,
  } from "../grid/layout";
  import { TILE_KINDS, TILES, type TileKind } from "../grid/registry";
  import { notchBand, notchShape, tilesFit, type GridShape } from "../grid/sizes";
  import type { TileSize } from "../grid/types";
  import { windowGrid } from "../grid/windowGrid.svelte";
  import { settings, updateSettings } from "../modules/settings/state.svelte";
  import Tile from "./Tile.svelte";
  import TileContent from "./TileContent.svelte";
  import TileGrid from "./TileGrid.svelte";

  /**
   * `pageId` : page affichée (l'écran d'accueil si absente ou inconnue).
   * `columns` : nombre de colonnes fixe (panneau de la fenêtre ancrée).
   * `emptyHint` : message d'une page vide hors édition, s'il diffère du message habituel.
   */
  let {
    editing = false,
    pageId,
    columns,
    emptyHint,
  }: { editing?: boolean; pageId?: string; columns?: number; emptyHint?: string } = $props();

  let pages = $derived(sanitizePages(settings.config?.layout.pages));
  let page = $derived(pageToShow(pages, pageId));
  let tiles = $derived(page.tiles);
  let draggedId = $state<string | null>(null);

  /**
   * Grilles où la page doit tenir : pour la page de l'encoche, celles de son format
   * (en haut ou en bas, et sur le côté, car l'encoche peut changer de bord) ; pour
   * une autre page, la fenêtre normale telle qu'elle est mesurée.
   */
  let grids = $derived.by((): GridShape[] => {
    const window = settings.config?.window;
    if (page.notch) {
      const band = notchBand(window?.notchSize ?? "small", window?.notchGrid);
      return [band, notchShape(band, true)];
    }
    return windowGrid.columns > 0 ? [{ columns: windowGrid.columns, rows: windowGrid.rows }] : [];
  });
  let sizes = $derived(tiles.map((tile) => tile.size));

  /** Une page pleine refuse une tuile de plus : elle ne défile jamais. */
  function fits(next: TileSize[]): boolean {
    return grids.every((grid) => tilesFit(next, grid));
  }

  let canAdd = $derived(fits([...sizes, "1x1"]));

  /** Taille possible pour la tuile `index` sans faire déborder la page. */
  function sizeFits(index: number, size: TileSize): boolean {
    return size === sizes[index] || fits(sizes.map((s, i) => (i === index ? size : s)));
  }
  let newKind = $state<TileKind>("timers");

  const SIZE_LABELS: Record<TileSize, string> = {
    "1x1": "Petite (1×1)",
    "2x1": "Large (2×1)",
    "2x2": "Grande (2×2)",
  };

  function save(next: TileConfig[]) {
    const id = page.id;
    void updateSettings((config) => {
      const target = config.layout.pages.find((p) => p.id === id);
      if (target) target.tiles = next;
    });
  }

  function drop(targetIndex: number) {
    if (draggedId) save(moveTile(tiles, draggedId, targetIndex));
    draggedId = null;
  }
</script>

<TileGrid {columns}>
  {#each tiles as tile, index (tile.id)}
    <Tile
      title={tile.title}
      size={tile.size}
      order={index}
      accent={TILES[tile.kind].accent}
      icon={TILES[tile.kind].icon}
      showHeader={editing}
      draggable={editing}
      data-editing={editing || undefined}
      data-dragging={draggedId === tile.id || undefined}
      ondragstart={() => (draggedId = tile.id)}
      ondragend={() => (draggedId = null)}
      ondragover={(event) => editing && event.preventDefault()}
      ondrop={(event) => {
        event.preventDefault();
        drop(index);
      }}
    >
      {#if editing}
        <div class="toolbar">
          <button
            type="button"
            class="key small icon"
            aria-label="Déplacer {tile.title} avant"
            disabled={index === 0}
            onclick={() => save(moveTile(tiles, tile.id, index - 1))}
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            class="key small icon"
            aria-label="Déplacer {tile.title} après"
            disabled={index === tiles.length - 1}
            onclick={() => save(moveTile(tiles, tile.id, index + 1))}
          >
            <ArrowRight size={14} />
          </button>
          <button
            type="button"
            class="key small icon danger"
            aria-label="Supprimer {tile.title}"
            onclick={() => save(removeTile(tiles, tile.id))}
          >
            <Trash2 size={14} />
          </button>
        </div>
        <label class="size">
          <span>Taille</span>
          <select
            aria-label="Taille de {tile.title}"
            value={tile.size}
            onchange={(event) =>
              save(resizeTile(tiles, tile.id, event.currentTarget.value as TileSize))}
          >
            {#each TILE_SIZES as size (size)}
              <option value={size} disabled={!sizeFits(index, size)}>{SIZE_LABELS[size]}</option>
            {/each}
          </select>
        </label>
        {@const EditOptions = TILES[tile.kind].EditOptions}
        {#if EditOptions}
          <div class="edit-options">
            <EditOptions {tile} />
          </div>
        {/if}
        <p class="hint">Glisser pour déplacer.</p>
      {:else}
        <TileContent {tile} />
      {/if}
    </Tile>
  {/each}

  {#if editing}
    <div class="add" data-full={!canAdd || undefined}>
      {#if canAdd}
        <label>
          <span>Ajouter une tuile</span>
          <select aria-label="Module de la nouvelle tuile" bind:value={newKind}>
            {#each TILE_KINDS as kind (kind)}
              <option value={kind}>{TILES[kind].title}</option>
            {/each}
          </select>
        </label>
        <button
          type="button"
          class="key small"
          onclick={() => save(addTile(tiles, newKind, allTiles(pages)))}
        >
          <Plus size={14} /> Ajouter
        </button>
      {:else}
        <p class="full" role="status">
          <strong>Page pleine</strong>
          {page.notch
            ? "Agrandissez le panneau de l'encoche dans les paramètres."
            : "Créez une autre page ou agrandissez la fenêtre dans les paramètres."}
        </p>
      {/if}
    </div>
  {/if}
</TileGrid>

{#if tiles.length === 0}
  <p class="empty">
    {editing
      ? "Cette page est vide : ajoutez une tuile."
      : (emptyHint ??
        "Cette page est vide. Cliquez sur « Modifier la disposition » pour y ajouter des tuiles.")}
  </p>
{/if}

<style>
  .hint {
    margin: 0;
  }

  .toolbar {
    display: flex;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
  }

  .size {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.5rem;
  }

  select {
    padding: 0.25rem 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .edit-options :global(.option) {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-bottom: 0.5rem;
  }

  .edit-options :global(.option-button) {
    margin-bottom: 0.5rem;
  }

  .add {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.75rem;
    border: 2px dashed var(--color-border);
    border-radius: var(--tile-radius);
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }

  .add label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .full {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin: 0;
    font-size: 0.75rem;
  }

  .full strong {
    color: var(--color-text);
    font-size: 0.875rem;
  }

  .empty {
    padding: 0 var(--tile-gap);
    color: var(--color-text-muted);
  }

  :global(.tile[data-editing]) {
    cursor: grab;
    border-style: dashed;
  }

  :global(.tile[data-dragging]) {
    opacity: 0.4;
  }
</style>
