<!--
  Tableau de bord : la grille de tuiles d'une page enregistrée dans la configuration.
  En mode édition, on peut ajouter, supprimer, déplacer (glisser-déposer ou flèches)
  et redimensionner les tuiles. Chaque changement est enregistré tout de suite.
-->
<script lang="ts">
  import { ArrowLeft, ArrowRight, Plus, Settings, Trash2 } from "@lucide/svelte";
  import type { TileConfig } from "../grid/defaultLayout";
  import {
    addTile,
    allTiles,
    moveTile,
    pageToShow,
    removeTile,
    resizeTile,
    sanitizePages,
  } from "../grid/layout";
  import { appliedAppearance, sanitizeAppearance, tileFill, tileText } from "../appearance";
  import { system } from "../appearance/state.svelte";
  import { TILE_KINDS, TILES, type TileKind } from "../grid/registry";
  import { notchBand, notchShape, tilesFit, type GridShape } from "../grid/sizes";
  import {
    CELLS_PER_UNIT,
    isPresetTileSize,
    PRESET_TILE_SIZES,
    presetTileSize,
    TILE_SPAN_LIMITS,
    TILE_SPAN_MIN,
    tileLook,
    tileSize,
    tileSpan,
    type PresetTileSize,
    type TileSize,
    type TileSpan,
  } from "../grid/types";
  import { windowGrid } from "../grid/windowGrid.svelte";
  import { otherProfileTiles } from "../grid/profiles";
  import { settings, updateSettings } from "../modules/settings/state.svelte";
  import Dialog from "./Dialog.svelte";
  import Tile from "./Tile.svelte";
  import TileContent from "./TileContent.svelte";
  import TileGrid from "./TileGrid.svelte";

  /**
   * `pageId` : page affichée (l'écran d'accueil si absente ou inconnue).
   * `columns` : nombre de colonnes fixe (panneau de la fenêtre ancrée).
   * `emptyHint` : message d'une page vide hors édition, s'il diffère du message habituel.
   * `docked` : vrai dans l'encoche ancrée (ses tuiles reprennent le style de la page de l'encoche).
   */
  let {
    editing = false,
    pageId,
    columns,
    emptyHint,
    docked = false,
  }: {
    editing?: boolean;
    pageId?: string;
    columns?: number;
    emptyHint?: string;
    docked?: boolean;
  } = $props();

  /** Réglages des tuiles et thème affiché : fond propre et style de chaque tuile. */
  let appearance = $derived(settings.config?.appearance);
  let tilesLook = $derived(sanitizeAppearance(appearance).custom?.tiles);
  let theme = $derived(appliedAppearance(appearance, system.dark, docked).theme);
  let pages = $derived(sanitizePages(settings.config?.layout.pages));
  /** Identifiants des tuiles des autres profils, réservés aux nouvelles tuiles. */
  let reservedTiles = $derived(settings.config ? otherProfileTiles(settings.config.layout) : []);
  let page = $derived(pageToShow(pages, pageId));
  let variant = $derived(tilesLook?.[docked || page.notch ? "notchPage" : "app"] ?? "theme");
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

  let canAdd = $derived(fits([...sizes, presetTileSize("1x1")]));

  /** Taille possible pour la tuile `index` sans faire déborder la page. */
  function sizeFits(index: number, size: TileSize): boolean {
    return size === sizes[index] || fits(sizes.map((s, i) => (i === index ? size : s)));
  }
  let newKind = $state<TileKind>("timers");

  const SIZE_LABELS: Record<PresetTileSize, string> = {
    "1x1": "Petite (1×1)",
    "2x1": "Large (2×1)",
    "2x2": "Grande (2×2)",
  };

  /**
   * Plus grande taille personnalisée : la plus petite des grilles où la page doit
   * tenir (les bornes générales tant que la fenêtre n'est pas mesurée).
   */
  let maxSpan = $derived<TileSpan>(
    grids.length > 0
      ? {
          columns: Math.min(...grids.map((grid) => grid.columns)),
          rows: Math.min(...grids.map((grid) => grid.rows)),
        }
      : TILE_SPAN_LIMITS,
  );

  /** Tuile dont on règle la taille personnalisée (elle a encore une taille proposée). */
  let customId = $state<string | null>(null);
  /** Tuile dont la dernière taille demandée ne tenait pas dans la page. */
  let refusedId = $state<string | null>(null);
  /** Tuile dont la fenêtre de réglages est ouverte (taille, options du module). */
  let settingsId = $state<string | null>(null);

  function chooseSize(tile: TileConfig, value: string) {
    refusedId = null;
    if (value === "custom") {
      customId = tile.id;
      return;
    }
    customId = null;
    save(resizeTile(tiles, tile.id, presetTileSize(value as PresetTileSize)));
  }

  /** Change la largeur ou la hauteur ; refusé si la page déborderait. */
  function setSpan(index: number, tile: TileConfig, change: Partial<TileSpan>): boolean {
    const span = { ...tileSpan(tile.size), ...change };
    if (!(span.columns >= TILE_SPAN_MIN.columns && span.rows >= TILE_SPAN_MIN.rows)) return false;
    const size = tileSize(span);
    if (!sizeFits(index, size)) {
      refusedId = tile.id;
      return false;
    }
    refusedId = null;
    customId = tile.id;
    save(resizeTile(tiles, tile.id, size));
    return true;
  }

  /** Lit un champ Largeur ou Hauteur ; un refus remet la valeur enregistrée. */
  function spanInput(
    index: number,
    tile: TileConfig,
    key: keyof TileSpan,
    input: HTMLInputElement,
  ) {
    const value = Math.round(Number(input.value));
    if (!setSpan(index, tile, { [key]: value })) input.value = String(tileSpan(tile.size)[key]);
  }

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
      fill={tileFill(tile, tilesLook, theme)}
      text={tileText(tile, tilesLook, theme)}
      {variant}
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
          <button
            type="button"
            class="key small icon"
            aria-label="Réglages de {tile.title}"
            title="Réglages"
            onclick={() => (settingsId = tile.id)}
          >
            <Settings size={14} />
          </button>
        </div>
        {#if settingsId === tile.id}
          {@const span = tileSpan(tile.size)}
          {@const custom = customId === tile.id || !isPresetTileSize(tile.size)}
          {@const EditOptions = TILES[tile.kind].EditOptions}
          <Dialog
            title="Réglages de {tile.title}"
            width="24rem"
            onclose={() => (settingsId = null)}
          >
            <div class="settings">
              <label class="size">
                <span>Taille</span>
                <select
                  aria-label="Taille de {tile.title}"
                  value={custom ? "custom" : tileLook(tile.size)}
                  onchange={(event) => chooseSize(tile, event.currentTarget.value)}
                >
                  {#each PRESET_TILE_SIZES as size (size)}
                    <option value={size} disabled={!sizeFits(index, presetTileSize(size))}>
                      {SIZE_LABELS[size]}
                    </option>
                  {/each}
                  <option value="custom">
                    Personnalisée{custom ? ` (${span.columns}×${span.rows})` : "…"}
                  </option>
                </select>
              </label>
              {#if custom}
                <div class="custom-size">
                  <input
                    type="number"
                    aria-label="Largeur de {tile.title} en cases"
                    title="Largeur en cases"
                    min={TILE_SPAN_MIN.columns}
                    max={maxSpan.columns}
                    step="1"
                    value={span.columns}
                    onchange={(event) => spanInput(index, tile, "columns", event.currentTarget)}
                  />
                  <span aria-hidden="true">×</span>
                  <input
                    type="number"
                    aria-label="Hauteur de {tile.title} en cases"
                    title="Hauteur en cases"
                    min={TILE_SPAN_MIN.rows}
                    max={maxSpan.rows}
                    step="1"
                    value={span.rows}
                    onchange={(event) => spanInput(index, tile, "rows", event.currentTarget)}
                  />
                  <span>cases</span>
                </div>
                {#if refusedId === tile.id}
                  <p class="refused" role="status">Trop grande : elle ne tient pas dans la page.</p>
                {/if}
              {/if}
              {#if EditOptions}
                <div class="edit-options">
                  <EditOptions {tile} />
                </div>
              {/if}
              <p class="hint">Glisser la tuile pour la déplacer.</p>
            </div>
          </Dialog>
        {/if}
      {:else}
        <TileContent {tile} />
      {/if}
    </Tile>
  {/each}

  {#if editing}
    <!-- Une case 1×1 de la grille, comme une tuile : la page ne déborde pas. -->
    <div
      class="add"
      data-full={!canAdd || undefined}
      style:grid-column="span {CELLS_PER_UNIT}"
      style:grid-row="span {CELLS_PER_UNIT}"
    >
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
          onclick={() => save(addTile(tiles, newKind, [...allTiles(pages), ...reservedTiles]))}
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

  /* Dans une petite tuile, les boutons passent sur une seconde ligne plutôt que d'être coupés. */
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
  }

  .settings {
    display: flex;
    flex-direction: column;
  }

  .size {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.5rem;
  }

  .custom-size {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-bottom: 0.5rem;
  }

  .custom-size input {
    width: 3.5rem;
    padding: 0.25rem 0.4rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .refused {
    margin: 0 0 0.5rem;
    color: var(--color-danger);
    font-size: 0.75rem;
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
