<!--
  Tuile générique de la grille. Chaque module place son contenu à l'intérieur.
  Le contenu est protégé par TileBoundary : s'il plante, la tuile affiche un message clair.
  Elle arrive en cascade selon son rang (`order`) et monte un peu au survol.
  Pas d'en-tête en temps normal : le contenu suffit à reconnaître la tuile. L'en-tête
  (icône + titre) n'apparaît qu'en mode édition, où le contenu n'est pas monté.
  Le titre reste toujours annoncé aux lecteurs d'écran (`aria-label`).
-->
<script lang="ts">
  import type { Component, Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import type { TextColors, TileStyle } from "../appearance";
  import { tileLook, tileSpan, type TileAccent, type TileSize } from "../grid/types";
  import { STAGGER_MAX } from "../motion";
  import TileBoundary from "./TileBoundary.svelte";

  interface Props extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
    title: string;
    size?: TileSize;
    accent?: TileAccent;
    /** Icône affichée à côté du titre (un composant de @lucide/svelte). */
    icon?: Component<{ size?: number | string }>;
    /** Fond propre à la tuile (couleur ou transparence) ; absent : celui du thème. */
    fill?: string;
    /** Couleurs du texte sur ce fond, si le fond est personnalisé ; absentes : celles du thème. */
    text?: TextColors;
    /** Style de la tuile : celui du thème, à plat ou en relief. */
    variant?: TileStyle;
    /** Affiche l'en-tête (icône + titre) : seulement en mode édition. */
    showHeader?: boolean;
    /** Rang dans la page : les tuiles arrivent l'une après l'autre (cascade). */
    order?: number;
    children?: Snippet;
  }

  let {
    title,
    size = "4x4",
    accent = "accent",
    fill,
    text,
    variant = "theme",
    icon: Icon,
    showHeader = false,
    order = 0,
    children,
    ...rest
  }: Props = $props();

  let span = $derived(tileSpan(size));
  /** Taille proposée la plus proche : règle les modules (`data-size`). */
  let look = $derived(tileLook(size));
</script>

<section
  {...rest}
  class="tile enter-cascade"
  data-size={look}
  data-style={variant}
  style:--i={Math.min(order, STAGGER_MAX)}
  style:--tile-fill={fill}
  style:--color-text={text?.text}
  style:--color-text-muted={text?.muted}
  style:--tile-title-color={text?.muted}
  style:grid-column="span {span.columns}"
  style:grid-row="span {span.rows}"
  style:--tile-family="var(--color-{accent})"
  aria-label={title}
>
  {#if showHeader}
    <header>
      {#if Icon}
        <span class="icon" aria-hidden="true"><Icon size={18} /></span>
      {/if}
      <h2>{title}</h2>
    </header>
  {/if}
  <div class="content">
    <TileBoundary name={title}>
      {@render children?.()}
    </TileBoundary>
  </div>
</section>

<style>
  .tile {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: 0.75rem;
    border: 1px solid var(--tile-border);
    /* Un seul accent à l'intérieur des tuiles ; la couleur de famille reste sur l'icône. */
    --tile-color: var(--color-accent);
    border-top: var(--tile-accent-width) solid var(--tile-accent-color, var(--tile-family));
    border-radius: var(--tile-radius);
    background: var(--tile-fill, var(--tile-bg));
    box-shadow: var(--tile-shadow);
    backdrop-filter: var(--tile-backdrop);
    overflow: hidden;
    transition:
      background-color var(--duration-fade),
      transform var(--duration-move) var(--spring);
  }

  /* Survol : la tuile monte de quelques pixels (pas en mouvement réduit). */
  .tile:hover {
    background: var(--tile-fill, var(--tile-bg-hover));
    transform: translateY(calc(var(--motion) * -3px));
  }

  /* Style « à plat » : ni bordure ni ombre. « En relief » : ombre et biseau. */
  .tile[data-style="flat"] {
    border: 0;
    box-shadow: none;
  }

  .tile[data-style="relief"] {
    box-shadow:
      0 12px 24px rgb(0 0 0 / 35%),
      inset 0 1px 0 rgb(255 255 255 / 20%),
      inset 0 -3px 0 rgb(0 0 0 / 25%);
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .icon {
    display: inline-flex;
    color: var(--tile-family);
  }

  h2 {
    margin: 0;
    color: var(--tile-title-color);
    font-size: var(--tile-title-size);
    font-weight: 600;
    text-transform: var(--tile-title-transform);
    letter-spacing: var(--tile-title-spacing);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Une tuile ne défile jamais : ses listes n'affichent que ce qui tient
     (action fitItems). Conteneur « tile » : un module adapte ses boutons à la
     place réelle avec `@container tile (max-height: …)`, voir DESIGN.md. */
  .content {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    container: tile / size;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }
</style>
