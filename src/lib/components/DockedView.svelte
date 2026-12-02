<!--
  Fenêtre ancrée sur un bord de l'écran, dans le style de l'encoche d'un MacBook
  (boring.notch) ou de la Dynamic Island d'un iPhone.
  - Repliée : une petite encoche noire collée au bord, raccordée à l'écran par deux
    coins creusés (« oreilles »), avec le logo ou entièrement noire.
  - La fenêtre (transparente) garde la taille du panneau ouvert : seule l'encoche
    dessinée change de taille. Sous Linux, elle a la taille de l'encoche quand
    celle-ci est repliée, et l'interface dit au Rust où est la souris.
  - Souris dessus : l'encoche s'étire jusqu'à la taille du panneau avec un ressort
    qui rebondit un peu, et les tuiles de la page de l'encoche apparaissent. C'est
    la seule page affichée : pas de rail.
  - Souris sortie : l'encoche se replie, avec un ressort sans rebond.
  - Échap (fenêtre active) : le panneau se replie tout de suite, et ne se rouvre
    qu'une fois la souris sortie de l'encoche puis revenue.
  - Raccourci global (Ctrl+Alt+Espace par défaut) : le Rust ouvre le panneau et lui
    donne le focus ; il reste ouvert sans la souris jusqu'au raccourci, à Échap ou
    à un clic ailleurs.
  - Une bande collée au bord de l'écran, à la place de l'encoche repliée, porte le
    bouton Détacher qui remet la fenêtre normale.
  - L'encoche est elle-même le bouton qui ouvre l'application (la fenêtre normale
    revient) : repliée comme ouverte, elle reste à sa place contre le bord, sans
    animation d'appui. Ouverte, le panneau lui laisse une bande de son épaisseur.
  - On peut aussi glisser l'encoche vers un autre bord de l'écran : une flèche montre
    le bord visé, et au lâcher elle s'y ancre, centrée (voir dock/dragToEdge.ts).
  Le suivi de la souris se fait dans le Rust (src-tauri/src/dock.rs).
-->
<script lang="ts">
  import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play } from "@lucide/svelte";
  import { untrack } from "svelte";
  import { prefersReducedMotion, Spring } from "svelte/motion";
  import { innerHeight, innerWidth } from "svelte/reactivity/window";
  import {
    collapseDock,
    NOTCH_ACTIVE_LENGTH,
    NOTCH_LENGTH,
    setDockHold,
    setDockNotch,
    type RailEdge,
    setDockPanel,
    setDockPointer,
  } from "../dock";
  import { dragToEdge } from "../dock/dragToEdge";
  import {
    live,
    pickActivity,
    playedRecently,
    togglePlayback,
    watchActivity,
  } from "../dock/activity.svelte";
  import {
    CLOSE_SPRING,
    foldedSize,
    notchPath,
    OPEN_SPRING,
    openSize,
    windowForPanel,
  } from "../dock/island";
  import { PANEL_BAR, panelLayout } from "../dock/panel";
  import { dock } from "../dock/state.svelte";
  import { notchPage, sanitizePages } from "../grid/layout";
  import { notchBand, notchShape } from "../grid/sizes";
  import { logError } from "../logging";
  import { settings, updateSettings } from "../modules/settings/state.svelte";
  import Dashboard from "./Dashboard.svelte";
  import NotchActivity from "./NotchActivity.svelte";
  import NotchProgress from "./NotchProgress.svelte";

  /** Seule la page de l'encoche s'affiche au survol. */
  let page = $derived(notchPage(sanitizePages(settings.config?.layout.pages)));
  let logo = $derived((settings.config?.window.notchStyle ?? "logo") === "logo");
  // Place fixe, d'après le format choisi dans les paramètres (voir grid/sizes.ts).
  let band = $derived(
    notchBand(settings.config?.window.notchSize ?? "small", settings.config?.window.notchGrid),
  );
  let layout = $derived(
    // Taille de l'écran inconnue (0 hors de Tauri) : pas de limite.
    panelLayout(
      notchShape(band, dock.edge === "left" || dock.edge === "right"),
      dock.edge,
      globalThis.screen?.availWidth || undefined,
      globalThis.screen?.availHeight || undefined,
    ),
  );

  // Le Rust donne cette taille à la fenêtre quand le panneau s'ouvre.
  $effect(() => {
    const size = windowForPanel(dock.edge, layout);
    setDockPanel(size.width, size.height).catch((e: unknown) => logError("ancrage", e));
  });

  // Activité en direct (morceau, minuteur) : l'encoche repliée s'allonge pour la montrer.
  $effect(() => watchActivity());
  // Relu à chaque lecture du morceau (toutes les 2 s) : un morceau en pause depuis
  // trop longtemps quitte alors l'encoche.
  let activity = $derived(pickActivity(live.track, live.runs, playedRecently(Date.now())));
  let vertical = $derived(dock.edge === "left" || dock.edge === "right");
  let notchLength = $derived(activity && !vertical ? NOTCH_ACTIVE_LENGTH : NOTCH_LENGTH);
  // Le Rust ouvre le panneau quand la souris s'arrête sur l'encoche : il doit
  // connaître sa longueur.
  $effect(() => {
    setDockNotch(notchLength).catch((e: unknown) => logError("ancrage", e));
  });

  // Souris dans la fenêtre ou non : sous Linux, c'est ce qui ouvre le panneau.
  $effect(() => {
    const root = document.documentElement;
    let inside = false;
    const send = (value: boolean) => {
      if (value === inside) return;
      inside = value;
      setDockPointer(value).catch((e: unknown) => logError("ancrage", e));
    };
    const enter = () => send(true);
    const leave = () => send(false);
    root.addEventListener("mouseenter", enter);
    root.addEventListener("mousemove", enter);
    root.addEventListener("mouseleave", leave);
    return () => {
      root.removeEventListener("mouseenter", enter);
      root.removeEventListener("mousemove", enter);
      root.removeEventListener("mouseleave", leave);
      send(false);
    };
  });

  /**
   * Échap replie le panneau ouvert. Un dialogue ouvert, ou un champ en cours de
   * saisie, prend la touche pour lui : il se ferme ou annule d'abord.
   */
  function onkeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || !dock.expanded) return;
    if (document.querySelector('[role="dialog"]')) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest("input, textarea, select"))
    ) {
      return;
    }
    event.preventDefault();
    collapseDock().catch((e: unknown) => logError("ancrage", e));
  }

  let folded = $derived(foldedSize(dock.edge, notchLength));
  let target = $derived(
    dock.expanded
      ? openSize(dock.edge, {
          width: innerWidth.current ?? layout.width,
          height: innerHeight.current ?? layout.height,
        })
      : folded,
  );

  /** Taille de l'encoche, animée par un ressort. */
  const size = new Spring(foldedSize("top"), OPEN_SPRING);

  $effect(() => {
    const spring = dock.expanded ? OPEN_SPRING : CLOSE_SPRING;
    size.stiffness = spring.stiffness;
    size.damping = spring.damping;
    void size.set(target, { instant: prefersReducedMotion.current });
  });

  // Changer de bord ne s'anime pas : l'encoche apparaît directement à sa place.
  $effect(() => {
    const edge = dock.edge;
    void size.set(
      foldedSize(
        edge,
        untrack(() => notchLength),
      ),
      { instant: true },
    );
  });

  /** Contour de l'encoche, oreilles comprises : suit la taille animée. */
  let outline = $derived(notchPath(dock.edge, size.current));

  /** Bord visé pendant que l'encoche est glissée (`null` : elle reste où elle est). */
  let aimed = $state<RailEdge | null>(null);
  const ARROWS = { top: ArrowUp, bottom: ArrowDown, left: ArrowLeft, right: ArrowRight };
  let Arrow = $derived(aimed ? ARROWS[aimed] : null);

  function hold(held: boolean) {
    setDockHold(held).catch((e: unknown) => logError("ancrage", e));
  }

  /** Encoche lâchée vers un autre bord : le Rust l'y replace en suivant le réglage. */
  function moveTo(edge: RailEdge) {
    void updateSettings((config) => (config.window.dock = edge));
  }

  /** Ouvre l'application : la fenêtre se détache du bord et redevient normale. */
  function popOut() {
    void updateSettings((config) => (config.window.dock = "none"));
  }
</script>

<svelte:window {onkeydown} />

<div
  class="dock"
  data-edge={dock.edge}
  data-expanded={dock.expanded || undefined}
  style:--panel-width="{layout.width}px"
  style:--panel-height="{layout.height}px"
  style:--band="{PANEL_BAR}px"
  style:--notch-width="{folded.width}px"
  style:--notch-height="{folded.height}px"
>
  <div
    class="island"
    style:width="{size.current.width}px"
    style:height="{size.current.height}px"
    data-folded-width={folded.width}
    data-folded-height={folded.height}
  >
    {#if activity?.kind === "music"}
      <NotchProgress {outline} edge={dock.edge} track={activity.track} />
    {/if}
    <div class="body" style:clip-path="path('{outline}')" data-outline={outline}>
      <div class="panel" inert={!dock.expanded} aria-hidden={!dock.expanded}>
        <div class="band" aria-hidden="true"></div>
        <div class="tiles">
          <Dashboard
            pageId={page.id}
            columns={layout.columns}
            emptyHint="La page de l'encoche est vide. Garnissez-la depuis la fenêtre normale, avec « Modifier la disposition »."
          />
        </div>
      </div>
      <!-- Placée après le panneau pour rester au-dessus de sa bande. -->
      <button
        type="button"
        class="notch"
        aria-label="Ouvrir l'application"
        title="Ouvrir l'application"
        onclick={popOut}
        use:dragToEdge={{
          edge: dock.edge,
          onhold: hold,
          onaim: (edge) => (aimed = edge),
          ondrop: moveTo,
        }}
      >
        {#if Arrow}
          <span class="aim" data-aim={aimed}>
            <Arrow size={16} aria-hidden="true" />
          </span>
        {:else if activity}
          <NotchActivity {activity} {vertical} />
        {:else if logo}
          <img src="/favicon.png" alt="" width="16" height="16" />
        {/if}
      </button>
      <!--
        Lecture/pause du morceau, posé sur le bout de l'encoche (à droite, ou en bas
        sur un bord vertical) : un bouton ne peut pas être dans un autre.
      -->
      {#if activity?.kind === "music" && !Arrow}
        {@const playing = activity.track.status === "playing"}
        <button
          type="button"
          class="play"
          aria-label={playing ? "Mettre en pause" : "Lecture"}
          title={playing ? "Mettre en pause" : "Lecture"}
          disabled={!activity.track.canPlayPause}
          onclick={() => void togglePlayback()}
        >
          {#if playing}
            <Pause size={12} fill="currentColor" aria-hidden="true" />
          {:else}
            <Play size={12} fill="currentColor" aria-hidden="true" />
          {/if}
        </button>
      {/if}
    </div>
  </div>
</div>

<style>
  .dock {
    --ear: 10px; /* NOTCH_EAR */
    --radius-folded: 14px; /* CORNER_MIN */

    position: fixed;
    inset: 0;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .dock[data-edge="top"] {
    align-items: flex-start;
  }

  .dock[data-edge="bottom"] {
    align-items: flex-end;
  }

  .dock[data-edge="left"] {
    justify-content: flex-start;
  }

  .dock[data-edge="right"] {
    justify-content: flex-end;
  }

  /* Taille animée par le ressort (style width/height). */
  .island {
    position: relative;
    flex-shrink: 0;
    transition: filter 300ms ease;
  }

  /*
    Fond noir de l'encoche, oreilles comprises : il déborde de `--ear` de chaque
    côté le long du bord et prend la forme du tracé `notchPath` (épaules
    arrondies, coins bas arrondis). L'ombre suit la forme grâce à `drop-shadow`.
  */
  .body {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background: #000;
  }

  [data-edge="top"] .body,
  [data-edge="bottom"] .body {
    inset: 0 calc(-1 * var(--ear));
  }

  [data-edge="left"] .body,
  [data-edge="right"] .body {
    inset: calc(-1 * var(--ear)) 0;
  }

  [data-expanded] .island {
    filter: drop-shadow(0 10px 15px rgb(0 0 0 / 45%));
  }

  /*
    L'encoche, bouton qui ouvre l'application : toujours à la taille de l'encoche
    repliée, centrée contre le bord. Aucune animation : ni ressort, ni enfoncement,
    ni transition ; seulement un fond discret au survol du panneau ouvert.
  */
  .notch {
    position: absolute;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--notch-width);
    height: var(--notch-height);
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }

  [data-edge="top"] .notch,
  [data-edge="bottom"] .notch {
    left: 50%;
    translate: -50% 0;
  }

  [data-edge="top"] .notch {
    top: 0;
  }

  [data-edge="bottom"] .notch {
    bottom: 0;
  }

  [data-edge="left"] .notch,
  [data-edge="right"] .notch {
    top: 50%;
    translate: 0 -50%;
  }

  [data-edge="left"] .notch {
    left: 0;
  }

  [data-edge="right"] .notch {
    right: 0;
  }

  [data-edge="top"] .notch {
    border-radius: 0 0 var(--radius-folded) var(--radius-folded);
  }

  [data-edge="bottom"] .notch {
    border-radius: var(--radius-folded) var(--radius-folded) 0 0;
  }

  [data-edge="left"] .notch {
    border-radius: 0 var(--radius-folded) var(--radius-folded) 0;
  }

  [data-edge="right"] .notch {
    border-radius: var(--radius-folded) 0 0 var(--radius-folded);
  }

  [data-expanded] .notch:hover {
    background: var(--notch-hover);
  }

  /* Glisser vers un autre bord : la flèche montre le bord visé. */
  .notch:global([data-dragging]) {
    cursor: grabbing;
  }

  .aim {
    display: flex;
    color: var(--color-accent);
  }

  .notch:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
  }

  .notch img {
    opacity: 0.85;
  }

  /*
    Lecture/pause : à la place de l'égaliseur, au bout de l'encoche (12 px du bord
    comme le contenu de NotchActivity), au-dessus du bouton de l'encoche.
  */
  .play {
    --size: 22px;
    --end: 12px;

    position: absolute;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--size);
    height: var(--size);
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.12);
    color: #f5f5f7;
    cursor: pointer;
  }

  .play:hover {
    background: rgb(255 255 255 / 0.22);
  }

  .play:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .play:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  [data-edge="top"] .play,
  [data-edge="bottom"] .play {
    left: calc(50% + var(--notch-width) / 2 - var(--end) - var(--size));
  }

  [data-edge="top"] .play {
    top: calc((var(--notch-height) - var(--size)) / 2);
  }

  [data-edge="bottom"] .play {
    bottom: calc((var(--notch-height) - var(--size)) / 2);
  }

  [data-edge="left"] .play,
  [data-edge="right"] .play {
    top: calc(50% + var(--notch-height) / 2 - var(--end) - var(--size));
  }

  [data-edge="left"] .play {
    left: calc((var(--notch-width) - var(--size)) / 2);
  }

  [data-edge="right"] .play {
    right: calc((var(--notch-width) - var(--size)) / 2);
  }

  /* Le panneau garde sa taille pendant l'animation : l'encoche le découvre. */
  .panel {
    position: absolute;
    display: flex;
    flex-direction: column;
    /* Taille du panneau ouvert, sans dépasser la fenêtre (BOUNCE_ROOM : 16 px). */
    width: min(var(--panel-width), calc(100vw - 2 * var(--ear) - 16px));
    height: min(var(--panel-height), calc(100vh - 16px));
    opacity: 0;
    transition: opacity 100ms ease;
  }

  [data-expanded] .panel {
    opacity: 1;
    transition: opacity 180ms ease 90ms;
  }

  [data-edge="top"] .panel,
  [data-edge="bottom"] .panel {
    left: 50%;
    transform: translateX(-50%);
  }

  [data-edge="top"] .panel {
    top: 0;
  }

  [data-edge="bottom"] .panel {
    bottom: 0;
  }

  [data-edge="left"] .panel,
  [data-edge="right"] .panel {
    width: min(var(--panel-width), calc(100vw - 16px));
    height: min(var(--panel-height), calc(100vh - 2 * var(--ear) - 16px));
    top: 50%;
    transform: translateY(-50%);
  }

  [data-edge="left"] .panel {
    left: 0;
  }

  [data-edge="right"] .panel {
    right: 0;
  }

  /* La bande est collée au bord de l'écran, les tuiles à côté. */
  [data-edge="bottom"] .panel {
    flex-direction: column-reverse;
  }

  [data-edge="left"] .panel {
    flex-direction: row;
  }

  [data-edge="right"] .panel {
    flex-direction: row-reverse;
  }

  /* Bande à la place de l'encoche repliée, centrée sur le bord de l'écran. */
  .band {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    height: var(--band);
  }

  [data-edge="left"] .band,
  [data-edge="right"] .band {
    width: var(--band);
    height: auto;
  }

  .tiles {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .island,
    .panel {
      transition: none;
    }
  }
</style>
