<!--
  Avancement du morceau en cours, tracé sur le contour de l'encoche : un trait part
  de l'oreille de début (à gauche, ou en haut sur un bord vertical), longe l'épaule,
  le fond et l'autre épaule, et s'allonge au fil de la lecture.
  Il reprend le tracé `notchPath` sans le retour le long du bord de l'écran, et se
  pose par-dessus le fond noir sans être découpé par lui.
-->
<script lang="ts">
  import type { DockEdge } from "../dock";
  import { currentPosition, type NowPlaying } from "../modules/music";
  import { sourceBrand, sourceColor } from "../modules/music/brand";

  let { outline, edge, track }: { outline: string; edge: DockEdge; track: NowPlaying } = $props();

  /** Couleur de marque de la source (rouge YouTube, vert Spotify…), vert par défaut. */
  let color = $derived(sourceColor(track));
  let brand = $derived(sourceBrand(track)?.name);

  /** Le tracé sans sa fermeture : le trait ne longe pas le bord de l'écran. */
  let line = $derived(outline.replace(/\s*Z\s*$/, ""));

  /** Fréquence de mise à jour : le trait glisse d'une valeur à l'autre en CSS. */
  const TICK_MS = 250;
  let now = $state(Date.now());
  $effect(() => {
    if (track.status !== "playing") return;
    const id = setInterval(() => (now = Date.now()), TICK_MS);
    return () => clearInterval(id);
  });

  /** Part écoulée, de 0 à 1 ; `null` sans durée connue. */
  let progress = $derived.by(() => {
    const position = currentPosition(track, now);
    if (position === null || !track.durationMs) return null;
    return Math.min(1, Math.max(0, position / track.durationMs));
  });
</script>

{#if progress !== null}
  <svg
    class="progress"
    data-edge={edge}
    data-progress={progress.toFixed(3)}
    data-brand={brand}
    style:--tick="{TICK_MS}ms"
    style:--progress-color={color}
    aria-hidden="true"
  >
    <path
      d={line}
      pathLength="1"
      stroke-dasharray="1 1"
      stroke-dashoffset={1 - progress}
      class:empty={progress === 0}
    />
  </svg>
{/if}

<style>
  /* Même boîte que le fond noir : l'encoche plus ses oreilles le long du bord. */
  .progress {
    position: absolute;
    z-index: 2;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }

  .progress:is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]),
  .progress:is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) {
    inset: 0 calc(-1 * var(--ear));
    width: calc(100% + 2 * var(--ear));
    height: 100%;
  }

  .progress[data-edge="left"],
  .progress[data-edge="right"] {
    inset: calc(-1 * var(--ear)) 0;
    width: 100%;
    height: calc(100% + 2 * var(--ear));
  }

  /* L'encoche reste noire dans tous les thèmes : couleur de la source (`brand.ts`). */
  path {
    fill: none;
    stroke: var(--progress-color);
    stroke-width: 3;
    stroke-linecap: round;
    transition:
      stroke-dashoffset var(--tick) linear,
      stroke 300ms ease;
  }

  /* À zéro, le bout arrondi dessinerait un point. */
  path.empty {
    visibility: hidden;
  }

  @media (prefers-reduced-motion: reduce) {
    path {
      transition: none;
    }
  }
</style>
