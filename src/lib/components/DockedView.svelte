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
  Avec `preview`, le même rendu sert d'aperçu dans la fenêtre normale (voir
  NotchPreview.svelte) : bord et état imposés, et rien n'est envoyé au Rust.
-->
<script lang="ts">
  import {
    ArrowDown,
    ArrowDownLeft,
    ArrowDownRight,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    ArrowUpLeft,
    ArrowUpRight,
    Pause,
    Play,
  } from "@lucide/svelte";
  import { untrack, type Snippet } from "svelte";
  import { prefersReducedMotion, Spring } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { innerHeight, innerWidth } from "svelte/reactivity/window";
  import {
    collapseDock,
    NOTCH_ACTIVE_LENGTH,
    NOTCH_LENGTH,
    setDockHold,
    setReduceMotion,
    setDockNotch,
    type RailEdge,
    setDockPanel,
    setDockPointer,
  } from "../dock";
  import { dragToEdge } from "../dock/dragToEdge";
  import { runningStopwatchTile } from "../modules/timers/stopwatch.svelte";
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
    earFor,
    notchPath,
    notchTrace,
    OPEN_SPRING,
    openSize,
    windowForPanel,
  } from "../dock/island";
  import { PANEL_BAR, panelLayout } from "../dock/panel";
  import { dock, dockKnown } from "../dock/state.svelte";
  import { buttonStyle, inkVars, sanitizeAppearance } from "../appearance";
  import { notchPage, sanitizePages } from "../grid/layout";
  import { notchBand, notchShape } from "../grid/sizes";
  import { logError } from "../logging";
  import { settings, updateSettings } from "../modules/settings/state.svelte";
  import Dashboard from "./Dashboard.svelte";
  import MediaLayer from "./MediaLayer.svelte";
  import NotchActivity from "./NotchActivity.svelte";
  import NotchProgress from "./NotchProgress.svelte";

  /** Aperçu dans la fenêtre normale : bord et état imposés, sans le Rust. */
  let { preview, app }: { preview?: { edge: RailEdge; expanded: boolean }; app?: Snippet } =
    $props();
  /** Fenêtre ancrée sur un bord (hors aperçu). */
  let docked = $derived(!preview && dock.edge !== "none");
  /** Fenêtre normale : cette surface est l'application, sans forme d'encoche. */
  let inApp = $derived(!preview && !!app && dockKnown() && dock.edge === "none");
  /** État de l'ancrage pas encore reçu du Rust : rien à montrer (ni application, ni encoche). */
  let pending = $derived(!preview && !!app && !dockKnown());
  /**
   * Fermeture : la fenêtre glisse encore vers la page de l'encoche. L'application reste la
   * surface, réduite avec la fenêtre ; elle s'efface quand la page apparaît.
   */
  let gliding = $derived(!preview && dock.gliding);
  /** L'application occupe la surface (fenêtre normale ou fermeture en cours). */
  let appVisible = $derived(!!app && (inApp || gliding));
  // Pas de bord (fenêtre normale) : l'encoche garde le dernier bord, à gauche par défaut.
  let edge = $derived(preview?.edge ?? (dock.edge === "none" ? "left" : dock.edge));
  let expanded = $derived(preview ? preview.expanded : dock.expanded);

  /** Seule la page de l'encoche s'affiche au survol. */
  let page = $derived(notchPage(sanitizePages(settings.config?.layout.pages)));
  let logo = $derived((settings.config?.window.notchStyle ?? "logo") === "logo");
  /** Boutons personnalisés : ceux de la page de l'encoche et de l'encoche (lecture). */
  let custom = $derived(sanitizeAppearance(settings.config?.appearance).custom);
  let buttons = $derived(custom?.buttons);
  /** Écriture de l'encoche et de sa page, quand elles sont personnalisées. */
  let notchInk = $derived(inkVars(custom?.notch.text));
  let pageInk = $derived(inkVars(custom?.notchPage.text));
  // Place fixe, d'après le format choisi dans les paramètres (voir grid/sizes.ts).
  let band = $derived(
    notchBand(settings.config?.window.notchSize ?? "small", settings.config?.window.notchGrid),
  );
  let layout = $derived(
    // Taille de l'écran inconnue (0 hors de Tauri) : pas de limite.
    panelLayout(
      notchShape(band, edge === "left" || edge === "right"),
      edge,
      globalThis.screen?.availWidth || undefined,
      globalThis.screen?.availHeight || undefined,
    ),
  );

  // Le Rust donne cette taille à la fenêtre quand le panneau s'ouvre.
  $effect(() => {
    if (preview || !docked) return;
    const size = windowForPanel(edge, layout);
    setDockPanel(size.width, size.height).catch((e: unknown) => logError("ancrage", e));
  });

  // Activité en direct (morceau, minuteur) : l'encoche repliée s'allonge pour la montrer.
  $effect(() => {
    if (!preview && !docked) return;
    return watchActivity();
  });
  // Relu à chaque lecture du morceau (toutes les 2 s) : un morceau en pause depuis
  // trop longtemps quitte alors l'encoche.
  let activity = $derived(
    pickActivity(
      live.track,
      live.runs,
      playedRecently(Date.now()),
      runningStopwatchTile(),
      live.alert,
    ),
  );
  let vertical = $derived(edge === "left" || edge === "right");
  let notchLength = $derived(activity && !vertical ? NOTCH_ACTIVE_LENGTH : NOTCH_LENGTH);
  // Le Rust ouvre le panneau quand la souris s'arrête sur l'encoche : il doit
  // connaître sa longueur.
  $effect(() => {
    if (preview || !docked) return;
    setDockNotch(notchLength).catch((e: unknown) => logError("ancrage", e));
  });

  // Souris dans la fenêtre ou non : sous Linux, c'est ce qui ouvre le panneau.
  $effect(() => {
    if (preview || !docked) return;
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
    if (preview || !docked || event.key !== "Escape" || event.defaultPrevented || !expanded) {
      return;
    }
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

  let folded = $derived(foldedSize(edge, notchLength));
  // Surface = fenêtre : pendant la fermeture elle suit la taille de la fenêtre, sans ressort.
  let target = $derived(
    appVisible
      ? {
          width: innerWidth.current ?? layout.width,
          height: innerHeight.current ?? layout.height,
        }
      : expanded
        ? openSize(
            edge,
            // L'aperçu a la taille que la fenêtre ancrée aurait.
            preview
              ? windowForPanel(edge, layout)
              : {
                  width: innerWidth.current ?? layout.width,
                  height: innerHeight.current ?? layout.height,
                },
          )
        : folded,
  );

  /** Taille de l'encoche, animée par un ressort. */
  const size = new Spring(foldedSize("top"), OPEN_SPRING);

  $effect(() => {
    const spring = expanded ? OPEN_SPRING : CLOSE_SPRING;
    size.stiffness = spring.stiffness;
    size.damping = spring.damping;
    void size.set(target, { instant: prefersReducedMotion.current || appVisible });
  });

  // Changer de bord ne s'anime pas : l'encoche apparaît directement à sa place,
  // repliée ou ouverte (l'aperçu peut changer de bord encoche ouverte).
  $effect(() => {
    void edge;
    void size.set(
      untrack(() => target),
      { instant: true },
    );
  });

  // Le retour à la fenêtre, côté Rust, respecte le même réglage de mouvement.
  $effect(() => {
    const reduced = prefersReducedMotion.current;
    setReduceMotion(reduced).catch((e: unknown) => logError("ancrage", e));
  });

  /** Contour de l'encoche, oreilles comprises : suit la taille animée. */
  let outline = $derived(notchPath(edge, size.current));
  /** Largeur des oreilles : elle grandit avec l'encoche, comme ses épaules. */
  let ear = $derived(earFor(edge, size.current));

  /** Bord visé pendant que l'encoche est glissée (`null` : elle reste où elle est). */
  let aimed = $state<RailEdge | null>(null);
  const ARROWS = {
    top: ArrowUp,
    bottom: ArrowDown,
    left: ArrowLeft,
    right: ArrowRight,
    "top-left": ArrowUpLeft,
    "top-right": ArrowUpRight,
    "bottom-left": ArrowDownLeft,
    "bottom-right": ArrowDownRight,
  };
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

{#snippet notchContent()}
  {#if Arrow}
    <span class="aim" data-aim={aimed}>
      <Arrow size={16} aria-hidden="true" />
    </span>
  {:else if activity}
    <NotchActivity {activity} {vertical} />
  {:else if logo && !custom?.notchMedia}
    <img src="/favicon.png" alt="" width="16" height="16" />
  {/if}
{/snippet}

<div
  class="dock"
  data-preview={preview ? true : undefined}
  data-edge={inApp ? undefined : edge}
  data-expanded={expanded || undefined}
  data-app={appVisible || undefined}
  data-gliding={gliding || undefined}
  style:visibility={pending ? "hidden" : undefined}
  style:--panel-width="{layout.width}px"
  style:--panel-height="{layout.height}px"
  style:--band="{PANEL_BAR}px"
  style:--notch-width="{folded.width}px"
  style:--ear={inApp ? "0px" : `${ear}px`}
  style:--notch-height="{folded.height}px"
>
  <div
    class="island"
    style:width={inApp ? "100%" : `${size.current.width}px`}
    style:height={inApp ? "100%" : `${size.current.height}px`}
    style:--color-text={notchInk?.text}
    style:--color-text-muted={notchInk?.muted}
    data-folded-width={folded.width}
    data-folded-height={folded.height}
  >
    {#if activity?.kind === "music" && !appVisible}
      <NotchProgress trace={notchTrace(edge, size.current)} {edge} track={activity.track} />
    {/if}
    <div
      class="body"
      style:clip-path={inApp ? "none" : `path('${outline}')`}
      data-outline={outline}
      inert={appVisible}
    >
      <svg class="shape" aria-hidden="true">
        <path d={outline} />
      </svg>
      {#if logo && custom?.notchMedia}
        <!-- Image ou vidéo de l'encoche : elle remplit toute la forme, oreilles et coins compris. -->
        <div class="notch-fill" aria-hidden="true">
          <MediaLayer
            name={custom.notchMedia}
            opacity={custom.notchMediaOpacity}
            focus={custom.notchMediaFocus}
          />
        </div>
      {/if}
      {#if !inApp}
        <div class="panel" inert={!expanded} aria-hidden={!expanded}>
          {#if custom?.notchPageBackground}
            <MediaLayer
              name={custom.notchPageBackground}
              opacity={custom.notchPageBackgroundOpacity}
              focus={custom.notchPageFocus}
            />
          {/if}
          <div class="band" aria-hidden="true"></div>
          <div
            class="tiles"
            style={buttonStyle(buttons?.notchPage)}
            style:--color-text={pageInk?.text}
            style:--color-text-muted={pageInk?.muted}
          >
            <Dashboard
              docked
              pageId={page.id}
              columns={layout.columns}
              emptyHint="La page de l'encoche est vide. Garnissez-la depuis la fenêtre normale, avec « Modifier la disposition »."
            />
          </div>
        </div>
      {/if}
      {#if !inApp}
        <!-- Placée après le panneau pour rester au-dessus de sa bande. -->
        {#if preview}
          <!-- Aperçu : l'encoche se montre, mais n'ouvre rien et ne se glisse pas. -->
          <span class="notch" data-testid="notch-preview-notch">{@render notchContent()}</span>
        {:else}
          <button
            type="button"
            class="notch"
            aria-label="Ouvrir l'application"
            title="Ouvrir l'application"
            onclick={popOut}
            use:dragToEdge={{
              edge,
              onhold: hold,
              onaim: (edge) => (aimed = edge),
              ondrop: moveTo,
            }}
          >
            {@render notchContent()}
          </button>
        {/if}
        <!--
        Lecture/pause du morceau, posé sur le bout de l'encoche (à droite, ou en bas
        sur un bord vertical) : un bouton ne peut pas être dans un autre.
      -->
        {#if activity?.kind === "music" && !Arrow}
          {@const playing = activity.track.status === "playing"}
          <button
            type="button"
            class="play"
            style={buttonStyle(buttons?.notch)}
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
      {/if}
    </div>
    {#if appVisible && app}
      <!-- L'application est la surface : elle se réduit avec la fenêtre puis s'efface sous la page. -->
      <div class="app-surface" out:fade={{ duration: 250 }}>
        {@render app()}
      </div>
    {/if}
  </div>
</div>

<style>
  .dock {
    --ear: 42px; /* NOTCH_EAR, puis suit l'ouverture (earFor) */
    /* Retrait du contenu aux bouts de l'encoche : le coin du fond y est peu profond. */
    --notch-inset: 26px;
    --radius-folded: 14px; /* survol du bouton de l'encoche ouverte */

    position: fixed;
    inset: 0;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  /* Aperçu : l'encoche se dessine dans son cadre, pas sur toute la fenêtre. */
  /* L'application est la surface (fenêtre normale, ou fermeture en cours). */
  .app-surface {
    position: absolute;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    isolation: isolate;
    clip-path: inset(0 round 0);
  }

  /* Fermeture : vers 0,5 s, l'application prend l'arrondi de la page de l'encoche (coins côté intérieur). */
  .dock[data-gliding] > .island > .app-surface {
    --round: 28px; /* CORNER_OPEN_RADIUS (island.ts) */
    transition: clip-path 350ms ease-in-out 500ms;
  }
  .dock[data-gliding][data-edge="left"] > .island > .app-surface {
    clip-path: inset(0 round 0 var(--round) var(--round) 0);
  }
  .dock[data-gliding][data-edge="right"] > .island > .app-surface {
    clip-path: inset(0 round var(--round) 0 0 var(--round));
  }
  .dock[data-gliding][data-edge="top"] > .island > .app-surface {
    clip-path: inset(0 round 0 0 var(--round) var(--round));
  }
  .dock[data-gliding][data-edge="bottom"] > .island > .app-surface {
    clip-path: inset(0 round var(--round) var(--round) 0 0);
  }

  /* Tant que l'application est la surface, le fond de la page de l'encoche est transparent. */
  .dock[data-app]:not([data-gliding]) > .island > .body {
    visibility: hidden;
  }

  /*
    Fermeture : la page de l'encoche passe au premier plan, comme au survol, sans son fond.
    Seul le fond de l'application reste dessous ; son contenu disparaît.
  */
  .dock[data-gliding] > .island > .body {
    z-index: 6;
  }
  .dock[data-gliding] > .island > .body > :is(.shape, .notch-fill),
  .dock[data-gliding] > .island > .body .panel :is(.band, :global(.media)) {
    visibility: hidden;
  }
  .dock[data-gliding] > .island > .app-surface > :global(.window) {
    visibility: hidden;
  }

  .dock[data-preview] {
    position: absolute;
  }

  /* Le panneau ouvert touche le bord de l'écran (sans marge au-dessus ni en dessous). */
  .dock[data-edge^="top"] {
    align-items: flex-start;
  }
  .dock[data-edge^="bottom"] {
    align-items: flex-end;
  }
  .dock[data-edge="left"] {
    justify-content: flex-start;
  }
  .dock[data-edge="right"] {
    justify-content: flex-end;
  }

  .dock:is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) {
    align-items: flex-start;
  }

  .dock:is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) {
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
  }

  /* Fond noir en SVG vectoriel, même tracé que le clip : bords nets à toute taille. */
  .shape {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }

  .shape path {
    fill: var(--notch-fill, #000);
    shape-rendering: geometricPrecision;
  }

  :is([data-edge="top"], [data-edge="bottom"]) .body {
    inset: 0 calc(-1 * var(--ear));
  }

  [data-edge="left"] .body,
  [data-edge="right"] .body {
    inset: calc(-1 * var(--ear)) 0;
  }

  [data-expanded] .island {
    filter: drop-shadow(0 10px 15px rgb(0 0 0 / 45%));
  }

  /* Pas d'ombre portée ni de flou pendant la fermeture (le glissement) : trop lourd à chaque image. */
  .dock[data-gliding] > .island {
    filter: none;
    transition: none;
  }
  .dock[data-gliding] > .island .app-surface :global(*) {
    backdrop-filter: none !important;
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

  :is([data-edge="top"], [data-edge="bottom"]) .notch {
    left: 50%;
    translate: -50% 0;
  }

  /*
    Coins : le bouton reste collé au coin, même panneau ouvert. Son contenu (logo,
    activité) se range dans la bande pleine de l'encoche en L, pas dans le creux.
  */
  /* Coins : le bouton reste collé à son coin, même panneau ouvert. */
  .dock:is([data-edge="top-left"], [data-edge="bottom-left"]) .notch {
    left: 0;
    justify-content: flex-start;
  }

  .dock:is([data-edge="top-right"], [data-edge="bottom-right"]) .notch {
    right: 0;
    justify-content: flex-end;
  }

  .dock:is([data-edge="top-left"], [data-edge="top-right"]) .notch {
    align-items: flex-start;
  }

  .dock:is([data-edge="bottom-left"], [data-edge="bottom-right"]) .notch {
    align-items: flex-end;
  }

  .dock:is(
      [data-edge="top-left"],
      [data-edge="top-right"],
      [data-edge="bottom-left"],
      [data-edge="bottom-right"]
    )
    .notch
    > :is(img, .aim) {
    margin: 8px;
  }

  .dock:is(
      [data-edge="top-left"],
      [data-edge="top-right"],
      [data-edge="bottom-left"],
      [data-edge="bottom-right"]
    )
    .notch
    > :global(.activity) {
    width: 100px;
    height: 32px;
    padding: 0 10px;
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .notch {
    top: 0;
  }

  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .notch {
    bottom: 0;
  }

  /* Coins : l'encoche se colle au coin de l'écran. */
  .dock:is([data-edge="top-left"], [data-edge="bottom-left"]) {
    justify-content: flex-start;
  }

  .dock:is([data-edge="top-right"], [data-edge="bottom-right"]) {
    justify-content: flex-end;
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

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .notch {
    border-radius: 0 0 var(--radius-folded) var(--radius-folded);
  }

  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .notch {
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
    Lecture/pause : à la place de l'égaliseur, au bout de l'encoche (`--notch-inset` du bord
    comme le contenu de NotchActivity), au-dessus du bouton de l'encoche.
  */
  .play {
    --size: 22px;
    --end: var(--notch-inset);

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
    background: var(--key-bg, rgb(255 255 255 / 0.12));
    box-shadow: var(--key-shadow, none);
    color: #f5f5f7;
    cursor: pointer;
  }

  .play:hover:not(:disabled) {
    background: var(--key-bg-hover, rgb(255 255 255 / 0.22));
  }

  .play:active:not(:disabled) {
    box-shadow: var(--key-shadow-pressed, none);
  }

  .play:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .play:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .play,
  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .play {
    left: calc(50% + var(--notch-width) / 2 - var(--end) - var(--size));
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .play {
    top: calc((var(--notch-height) - var(--size)) / 2);
  }

  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .play {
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
    background: var(--notch-page-fill, transparent);
    /* Le média de fond (MediaLayer) passe derrière les tuiles, au-dessus de la couleur. */
    isolation: isolate;
    opacity: 0;
    transition: opacity 100ms ease;
  }

  /* Média de l'encoche : posé sur le fond noir, il couvre tout le `.body` (le clip le découpe au contour). */
  .notch-fill {
    position: absolute;
    inset: 0;
    isolation: isolate;
    pointer-events: none;
    transition: opacity 180ms ease;
  }

  /* Page ouverte : le fond est celui de la page (ou du média de la page), pas celui de l'encoche. */
  [data-expanded] .notch-fill {
    opacity: 0;
  }

  [data-expanded] .panel {
    opacity: 1;
    transition: opacity 180ms ease 90ms;
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .panel,
  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .panel {
    left: 50%;
    transform: translateX(-50%);
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]) .panel {
    top: 0;
  }

  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .panel {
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

  /* Le cadre de l'aperçu a la taille de la fenêtre ancrée : le panneau y tient. */
  [data-preview] .panel {
    width: var(--panel-width);
    height: var(--panel-height);
  }

  /* La bande est collée au bord de l'écran, les tuiles à côté. */
  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) .panel {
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
