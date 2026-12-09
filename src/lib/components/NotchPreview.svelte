<!--
  Aperçu en direct de l'encoche, dans la fenêtre normale : le rendu de la fenêtre
  ancrée (DockedView, en mode aperçu) dans un petit « écran ». Il suit tout de suite
  les réglages (taille du panneau, style de l'encoche repliée) et les tuiles de la
  page de l'encoche. On choisit le bord et l'état (ouverte ou repliée) à montrer.
  Comme l'encoche réelle, il reste en Sombre quel que soit le thème.
  `compact` : plus petit (section « Encoche » des paramètres).
-->
<script lang="ts">
  import { DOCK_EDGE_LABELS, type RailEdge } from "../dock";
  import { windowForPanel } from "../dock/island";
  import { panelLayout } from "../dock/panel";
  import { notchBand, notchShape } from "../grid/sizes";
  import { settings } from "../modules/settings/state.svelte";
  import DockedView from "./DockedView.svelte";

  let { compact = false }: { compact?: boolean } = $props();

  const EDGES: RailEdge[] = ["top", "bottom", "left", "right"];

  /** Bord montré : celui où l'encoche s'ancre d'habitude (haut s'il n'y en a pas). */
  function usualEdge(): RailEdge {
    const last = settings.config?.window.lastDock;
    return last && last !== "none" ? last : "top";
  }

  let chosen = $state<RailEdge | null>(null);
  let edge = $derived(chosen ?? usualEdge());
  let expanded = $state(true);

  // Taille de la fenêtre ancrée, calculée comme dans DockedView.
  let band = $derived(
    notchBand(settings.config?.window.notchSize ?? "small", settings.config?.window.notchGrid),
  );
  let vertical = $derived(edge === "left" || edge === "right");
  let frame = $derived(
    windowForPanel(
      edge,
      panelLayout(
        notchShape(band, vertical),
        edge,
        globalThis.screen?.availWidth || undefined,
        globalThis.screen?.availHeight || undefined,
      ),
    ),
  );

  /** Place disponible : l'aperçu se réduit pour y tenir, sans jamais grandir. */
  let available = $state(0);
  let stage = $state<HTMLElement>();
  $effect(() => {
    const element = stage;
    if (!element || typeof ResizeObserver !== "function") return;
    // Lecture au cadre suivant, pour ne pas changer la mise en page pendant la notification.
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => (available = element.clientWidth));
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  });
  let maxHeight = $derived(compact ? 260 : 420);
  let scale = $derived(
    available > 0 ? Math.min(1, available / frame.width, maxHeight / frame.height) : 1,
  );
</script>

<div class="notch-preview">
  <div class="controls">
    <div class="group" role="group" aria-label="Bord de l'aperçu">
      {#each EDGES as value (value)}
        <button
          type="button"
          class="key small"
          aria-pressed={edge === value}
          onclick={() => (chosen = value)}
        >
          {DOCK_EDGE_LABELS[value]}
        </button>
      {/each}
    </div>
    <div class="group" role="group" aria-label="État de l'aperçu">
      <button
        type="button"
        class="key small"
        aria-pressed={expanded}
        onclick={() => (expanded = true)}
      >
        Ouverte
      </button>
      <button
        type="button"
        class="key small"
        aria-pressed={!expanded}
        onclick={() => (expanded = false)}
      >
        Repliée
      </button>
    </div>
  </div>

  <div class="stage" bind:this={stage}>
    <div
      class="scaled"
      style:width="{frame.width * scale}px"
      style:height="{frame.height * scale}px"
    >
      <div
        class="screen theme-dark"
        data-testid="notch-preview"
        data-edge={edge}
        data-expanded={expanded || undefined}
        style:width="{frame.width}px"
        style:height="{frame.height}px"
        style:scale
      >
        <DockedView preview={{ edge, expanded }} />
      </div>
    </div>
  </div>
</div>

<style>
  .notch-preview {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    min-width: 0;
  }

  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem 1rem;
  }

  .group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .stage {
    display: flex;
    justify-content: center;
    min-width: 0;
  }

  .scaled {
    position: relative;
    flex: none;
  }

  /*
    L'« écran » : un fond de bureau assez clair pour détacher l'encoche noire et ses
    oreilles. Le bord de l'encoche reste droit, comme le bord de l'écran.
  */
  .screen {
    background:
      radial-gradient(
        80% 120% at 20% 0%,
        color-mix(in srgb, var(--color-accent) 22%, transparent),
        transparent 70%
      ),
      radial-gradient(
        70% 110% at 100% 100%,
        color-mix(in srgb, var(--color-purple) 22%, transparent),
        transparent 70%
      ),
      var(--color-surface-hover);
    position: absolute;
    top: 0;
    left: 0;
    overflow: hidden;
    transform-origin: 0 0;
    border-radius: var(--tile-radius);
    box-shadow: var(--groove-shadow);
  }

  .screen:is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) {
    border-top-left-radius: 0;
    border-top-right-radius: 0;
  }

  .screen:is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }

  .screen[data-edge="left"] {
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
  }

  .screen[data-edge="right"] {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }
</style>
