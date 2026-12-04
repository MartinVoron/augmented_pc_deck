<!-- Sous-page « Tuiles » : transparence, style par zone et couleur de chaque tuile. -->
<script lang="ts">
  import {
    customize,
    DEFAULT_TILES,
    resolveTheme,
    sanitizeAppearance,
    tileBaseColor,
    type TileStyle,
    type TilesLook,
  } from "../../appearance";
  import { system } from "../../appearance/state.svelte";
  import { sanitizePages } from "../../grid/layout";
  import { settings, updateSettings } from "./state.svelte";

  let appearance = $derived(sanitizeAppearance(settings.config?.appearance));
  let look = $derived(appearance.custom?.tiles ?? DEFAULT_TILES);
  let theme = $derived(resolveTheme(appearance, system.dark));
  let pages = $derived(sanitizePages(settings.config?.layout.pages));

  /** Styles proposés pour une zone, dans l'ordre affiché. */
  const STYLES: { id: TileStyle; label: string }[] = [
    { id: "theme", label: "Thème" },
    { id: "flat", label: "À plat" },
    { id: "relief", label: "En relief" },
  ];

  const ZONES: { zone: "app" | "notchPage"; label: string }[] = [
    { zone: "app", label: "Application" },
    { zone: "notchPage", label: "Page de l'encoche" },
  ];

  function changeLook(patch: Partial<TilesLook>): Promise<void> {
    return updateSettings((config) => {
      config.appearance = customize(config.appearance, (next) => {
        next.tiles = { ...(next.tiles ?? DEFAULT_TILES), ...patch };
      });
    });
  }

  /** Couleur propre d'une tuile (`null` : celle du thème). */
  function setTileColor(id: string, color: string | null): Promise<void> {
    return updateSettings((config) => {
      for (const page of config.layout.pages) {
        for (const tile of page.tiles) {
          if (tile.id !== id) continue;
          if (color === null) delete tile.color;
          else tile.color = color;
        }
      }
    });
  }

  /** Remet les tuiles à leur apparence du thème : transparence, styles et couleurs. */
  function resetAll(): Promise<void> {
    return updateSettings((config) => {
      config.appearance = customize(config.appearance, (next) => delete next.tiles);
      for (const page of config.layout.pages) {
        for (const tile of page.tiles) delete tile.color;
      }
    });
  }
</script>

{#if settings.config}
  <h3>Transparence</h3>
  <div class="field">
    <label for="tiles-opacity">Opacité des tuiles</label>
    <span class="slider">
      <input
        id="tiles-opacity"
        type="range"
        min="0"
        max="100"
        step="5"
        value={look.opacity}
        aria-valuetext="{look.opacity} %"
        onchange={(event) => changeLook({ opacity: Number(event.currentTarget.value) })}
      />
      <output for="tiles-opacity">{look.opacity} %</output>
    </span>
  </div>
  <p class="hint">
    100 % : tuiles pleines, comme le thème. 0 % : tuiles invisibles. S'applique aussi aux tuiles de
    couleur propre.
  </p>

  <h3>Style</h3>
  {#each ZONES as { zone, label } (zone)}
    <div class="row">
      <span class="name" id="style-{zone}">{label}</span>
      <span class="segment" role="group" aria-labelledby="style-{zone}">
        {#each STYLES as style (style.id)}
          <button
            type="button"
            class="key small"
            class:selected={look[zone] === style.id}
            aria-pressed={look[zone] === style.id}
            onclick={() => changeLook({ [zone]: style.id })}
          >
            {style.label}
          </button>
        {/each}
      </span>
    </div>
  {/each}
  <p class="hint">À plat : sans bordure ni ombre. En relief : ombre portée et biseau.</p>

  <h3>Couleur par tuile</h3>
  {#each pages as page (page.id)}
    <h4>{page.name}{page.notch ? " (encoche)" : ""}</h4>
    {#if page.tiles.length === 0}
      <p class="hint">Aucune tuile sur cette page.</p>
    {/if}
    {#each page.tiles as tile (tile.id)}
      <div class="row">
        <span class="name">{tile.title}</span>
        <input
          type="color"
          aria-label="Couleur : {tile.title} ({page.name})"
          value={tile.color ?? tileBaseColor(theme)}
          onchange={(event) => setTileColor(tile.id, event.currentTarget.value)}
        />
        <button
          type="button"
          class="key small"
          disabled={tile.color === undefined}
          onclick={() => setTileColor(tile.id, null)}
        >
          Défaut
        </button>
      </div>
    {/each}
  {/each}
  <p class="hint">
    Une couleur remplace le fond de la tuile. Le texte s'adapte pour rester lisible.
  </p>

  <div class="reset">
    <button type="button" class="key" onclick={resetAll}>Réinitialiser</button>
  </div>
{/if}

<style>
  h3 {
    margin: 1.25rem 0 0.25rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  h3:first-child {
    margin-top: 0;
  }

  h4 {
    margin: 0.75rem 0 0.25rem;
    font-size: 0.875rem;
    font-weight: 600;
  }

  .field,
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.4rem 0;
    font-size: 0.875rem;
  }

  .name {
    flex: 1;
  }

  .slider {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .slider output {
    min-width: 3rem;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .segment {
    display: inline-flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .segment .selected {
    border-color: var(--color-accent);
    color: var(--key-selected-fg, var(--color-accent));
  }

  input[type="color"] {
    width: 2.25rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .reset {
    margin-top: 1rem;
  }
</style>
