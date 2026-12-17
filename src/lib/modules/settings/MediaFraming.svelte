<!-- Cadrage d'un média : la partie visible se choisit en glissant l'aperçu, aux flèches ou avec le zoom. -->
<script lang="ts">
  import { foldedSize, notchPath, outlineSize } from "../../dock/island";
  import type { DockEdge } from "../../dock";
  import { MEDIA_ZOOM_MAX, type MediaFocus } from "../../appearance";
  import MediaLayer from "../../components/MediaLayer.svelte";

  let {
    id,
    label,
    name,
    focus,
    shape,
    edge,
    pageSize,
    onsave,
  }: {
    id: string;
    label: string;
    name: string;
    focus?: MediaFocus;
    /** Forme de l'aperçu : celle de l'encoche repliée, ou celle de la page ouverte. */
    shape: "notch" | "page";
    /** Bord ou coin de l'ancrage : l'aperçu prend son sens et sa forme. */
    edge: DockEdge;
    /** Taille réelle de la page, en pixels (forme `page` seulement). */
    pageSize?: { width: number; height: number };
    onsave: (focus: MediaFocus) => void;
  } = $props();

  /** Largeur maximale de l'aperçu, et hauteur maximale d'une page, en pixels. */
  const PREVIEW_WIDTH = 288;
  const PREVIEW_HEIGHT = 200;
  const DEFAULT_FOCUS: MediaFocus = { x: 50, y: 50, zoom: 100 };

  /**
   * Zone cadrée en pixels réels, avec le tracé de sa forme au bord de l'ancrage
   * (oreilles comprises), comme le dessine le tableau de bord.
   */
  let BODY = $derived.by(() => {
    const size =
      shape === "notch"
        ? foldedSize(edge)
        : (pageSize ?? { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT });
    return { ...outlineSize(edge, size), outline: notchPath(edge, size) };
  });
  let SCALE = $derived(Math.min(PREVIEW_WIDTH / BODY.width, PREVIEW_HEIGHT / BODY.height));

  let framing: MediaFocus | undefined = $state();
  let framed = $derived(framing ?? focus ?? DEFAULT_FOCUS);
  let drag: { x: number; y: number; start: MediaFocus; width: number; height: number } | undefined;

  function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  /** Enregistre le cadrage ; le parent le ramène à rien s'il est celui par défaut. */
  function save(next: MediaFocus) {
    framing = undefined;
    onsave(next);
  }

  function startFraming(event: PointerEvent) {
    const frame = event.currentTarget as HTMLElement;
    frame.setPointerCapture(event.pointerId);
    drag = {
      x: event.clientX,
      y: event.clientY,
      start: framed,
      width: frame.clientWidth,
      height: frame.clientHeight,
    };
  }

  function moveFraming(event: PointerEvent) {
    if (!drag) return;
    framing = {
      x: clamp(drag.start.x - ((event.clientX - drag.x) / drag.width) * 100, 0, 100),
      y: clamp(drag.start.y - ((event.clientY - drag.y) / drag.height) * 100, 0, 100),
      zoom: drag.start.zoom,
    };
  }

  function endFraming() {
    const next = framing;
    drag = undefined;
    if (next) save(next);
  }

  /** Flèches : l'image se déplace de 5 %, comme avec un glissement. */
  const NUDGE: Record<string, [number, number]> = {
    ArrowLeft: [5, 0],
    ArrowRight: [-5, 0],
    ArrowUp: [0, 5],
    ArrowDown: [0, -5],
  };

  function nudgeFraming(event: KeyboardEvent) {
    const move = NUDGE[event.key];
    if (!move) return;
    event.preventDefault();
    save({
      x: clamp(framed.x + move[0], 0, 100),
      y: clamp(framed.y + move[1], 0, 100),
      zoom: framed.zoom,
    });
  }
</script>

<div class="field framing">
  <span class="name" id="{id}-label">{label}</span>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex,a11y_no_noninteractive_element_interactions -->
  <span
    class="focus-frame"
    role="application"
    aria-labelledby="{id}-label"
    tabindex="0"
    style:width="{BODY.width * SCALE}px"
    style:height="{BODY.height * SCALE}px"
    onpointerdown={startFraming}
    onpointermove={moveFraming}
    onpointerup={endFraming}
    onpointercancel={endFraming}
    onkeydown={nudgeFraming}
  >
    <span
      class="focus-body"
      class:notch={shape === "notch"}
      style:width="{BODY.width}px"
      style:height="{BODY.height}px"
      style:transform="scale({SCALE})"
      style:clip-path={`path('${BODY.outline}')`}
    >
      <MediaLayer {name} focus={framed} />
    </span>
  </span>
  <span class="slider">
    <label for="{id}-zoom">Zoom</label>
    <input
      id="{id}-zoom"
      type="range"
      min="100"
      max={MEDIA_ZOOM_MAX}
      step="5"
      value={framed.zoom}
      aria-valuetext="{framed.zoom} %"
      oninput={(event) => (framing = { ...framed, zoom: Number(event.currentTarget.value) })}
      onchange={(event) => save({ ...framed, zoom: Number(event.currentTarget.value) })}
    />
    <output for="{id}-zoom">{framed.zoom} %</output>
  </span>
  <button type="button" class="key" onclick={() => save(DEFAULT_FOCUS)}>Recentrer</button>
</div>

<style>
  .framing {
    flex-wrap: wrap;
  }

  .focus-frame {
    position: relative;
    display: block;
    cursor: grab;
    touch-action: none;
    border-radius: 0.5rem;
  }

  /* L'encoche réelle est toujours noire, quel que soit le thème. */
  .focus-body.notch {
    background: #000;
  }

  .focus-frame:active {
    cursor: grabbing;
  }

  .focus-frame:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  /* Zone cadrée : mise à l'échelle depuis le coin, découpée à la forme de l'encoche. */
  .focus-body {
    position: absolute;
    left: 0;
    top: 0;
    isolation: isolate;
    overflow: hidden;
    transform-origin: 0 0;
    background: var(--color-surface);
    pointer-events: none;
  }
</style>
