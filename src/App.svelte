<script lang="ts">
  import { Check, LayoutGrid, Settings } from "@lucide/svelte";
  import { untrack } from "svelte";
  import { inkVars, sanitizeAppearance } from "./lib/appearance";
  import { syncAppearance, watchSystemScheme } from "./lib/appearance/state.svelte";
  import Dashboard from "./lib/components/Dashboard.svelte";
  import AppBackdrop from "./lib/components/AppBackdrop.svelte";
  import DockedView from "./lib/components/DockedView.svelte";
  import NotchPreview from "./lib/components/NotchPreview.svelte";
  import { panelLayout } from "./lib/dock/panel";
  import { dock, dockKnown, watchDock } from "./lib/dock/state.svelte";
  import { notchBand, notchShape } from "./lib/grid/sizes";
  import PageActions from "./lib/components/PageActions.svelte";
  import Rail from "./lib/components/Rail.svelte";
  import { pageToShow, sanitizePages } from "./lib/grid/layout";
  import {
    appliquerPresentation,
    estRaccourciPresentation,
    togglePresentation,
  } from "./lib/presentation.svelte";
  import { applyWindowPreset, measureGrid } from "./lib/grid/windowGrid.svelte";
  import TitleBar from "./lib/components/TitleBar.svelte";
  import { getAppVersion } from "./lib/modules/app";
  import SettingsScreen from "./lib/modules/settings/SettingsScreen.svelte";
  import { loadSettings, settings } from "./lib/modules/settings/state.svelte";
  import {
    closeSettings,
    openSettings,
    settingsScreen,
  } from "./lib/navigation/settingsScreen.svelte";

  let error = $state("");
  let editing = $state(false);
  /** Page affichée ; l'application s'ouvre sur l'écran d'accueil. */
  let pageId = $state("");

  let pages = $derived(sanitizePages(settings.config?.layout.pages));
  /** Écriture de la page de l'encoche (aperçu dans la fenêtre), quand elle est personnalisée. */
  let pageInk = $derived(
    inkVars(sanitizeAppearance(settings.config?.appearance).custom?.notchPage.text),
  );
  let currentPage = $derived(pageToShow(pages, pageId));
  let currentPageId = $derived(currentPage.id);

  /** Affiche une page, en quittant les paramètres s'ils sont ouverts. */
  function selectPage(id: string) {
    pageId = id;
    closeSettings();
  }

  // Vérifie que l'interface et le Rust communiquent bien.
  getAppVersion().catch((e: Error) => (error = e.message));

  void loadSettings();

  // Ancrée sur un bord de l'écran, la fenêtre devient une encoche (voir DockedView).
  let docked = $derived(dock.edge !== "none");
  // Fermeture : l'application reste affichée pendant qu'elle se réduit, et se fond dans la page.
  let morphing = $derived(docked && dock.gliding);
  /** Taille de la page de l'encoche (bords simples) : l'application se découpe à cette forme. */
  let panel = $derived.by(() => {
    const edge = dock.edge;
    if (edge !== "top" && edge !== "bottom" && edge !== "left" && edge !== "right")
      return undefined;
    const band = notchBand(
      settings.config?.window.notchSize ?? "small",
      settings.config?.window.notchGrid,
    );
    return panelLayout(
      notchShape(band, edge === "left" || edge === "right"),
      edge,
      globalThis.screen?.availWidth || undefined,
      globalThis.screen?.availHeight || undefined,
    );
  });
  $effect(() => watchDock());
  // Thème choisi dans les paramètres, clair ou sombre selon Windows si demandé.
  $effect(() => watchSystemScheme());
  // Mode présentation : Ctrl+Maj+P floute les textes personnels (voir presentation.svelte.ts).
  $effect(() => appliquerPresentation());
  function onkeydown(event: KeyboardEvent) {
    if (!estRaccourciPresentation(event)) return;
    event.preventDefault();
    togglePresentation();
  }

  // Grille de la fenêtre normale : mesurée à chaque changement de taille, et
  // format choisi (Petit, Moyen, Grand) appliqué à la fenêtre.
  let content = $state<HTMLElement>();
  let footer = $state<HTMLElement>();
  /** Hauteur du pied de page, gardée quand les paramètres le cachent. */
  let reserved = 0;
  let loaded = $derived(settings.config !== undefined);
  let windowSize = $derived(settings.config?.window.windowSize ?? "medium");
  let fullscreen = $derived(settings.config?.window.fullscreen ?? false);
  function gridArea(element: HTMLElement) {
    if (footer) reserved = footer.offsetHeight;
    return { content: element, reserved };
  }
  $effect(() => {
    const element = content;
    if (!element || typeof ResizeObserver !== "function") return;
    // Mesure au cadre suivant : une mise en page faite pendant la notification
    // de l'observateur déclenche une nouvelle notification (boucle).
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => measureGrid(gridArea(element)));
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  });
  // Seulement quand le format, l'ancrage ou le plein écran changent : la fenêtre
  // garde sinon sa taille. Pas avant de connaître l'ancrage : au démarrage en
  // encoche, la fenêtre prendrait la taille du format et, sous Linux, ne pourrait
  // plus redevenir une encoche (non redimensionnable).
  $effect(() => {
    const size = windowSize;
    if (!loaded || !dockKnown() || docked || fullscreen) return;
    untrack(() => {
      if (content) void applyWindowPreset(size, gridArea(content));
    });
  });
  $effect(() => syncAppearance(docked));
  $effect(() => {
    // Fond transparent : seule l'encoche dessinée se voit.
    document.documentElement.toggleAttribute("data-docked", docked);
  });
</script>

<svelte:window {onkeydown} />

{#if !docked || morphing}
  <div
    class="app-layer"
    data-morphing={morphing || undefined}
    data-edge={dock.edge}
    style:--panel-width={panel ? `${panel.width}px` : undefined}
    style:--panel-height={panel ? `${panel.height}px` : undefined}
  >
    <AppBackdrop />
    <div class="window">
      <div class="body">
        <!-- Fenêtre normale : le rail est à gauche (l'encoche suit son bord, voir DockedView). -->
        <Rail edge="left" thin currentId={currentPageId} {editing} onselect={selectPage}>
          {#snippet actions()}
            <button
              type="button"
              aria-label={editing ? undefined : "Modifier la disposition"}
              aria-pressed={editing}
              onclick={() => {
                editing = !editing;
                closeSettings();
              }}
            >
              {#if editing}
                <Check size={18} /><span class="label">Terminé</span>
              {:else}
                <LayoutGrid size={18} /><span class="label">Disposition</span>
              {/if}
            </button>
            <button
              type="button"
              aria-label="Ouvrir les paramètres"
              title="Paramètres"
              onclick={() => openSettings()}
            >
              <Settings size={18} />
              <span class="label">Paramètres</span>
            </button>
          {/snippet}
        </Rail>
        <div class="column">
          <TitleBar />
          {#if dock.refused}
            <p class="dock-refused" role="status">
              Ton bureau ne laisse pas l'application se placer contre le bord de l'écran : l'encoche
              ne peut pas s'y coller, la fenêtre est revenue en mode normal.
              <button type="button" onclick={() => (dock.refused = false)}>OK</button>
            </p>
          {/if}
          <div class="content" bind:this={content}>
            {#if settingsScreen.open}
              <SettingsScreen onclose={closeSettings} />
            {:else}
              <main>
                {#if editing}
                  <PageActions currentId={currentPageId} onselect={selectPage} />
                {/if}
                {#if currentPage.notch && !editing}
                  <!-- Page de l'encoche : son rendu réel, tuiles comprises (voir NotchPreview). -->
                  <div
                    class="notch-page"
                    style:--color-text={pageInk?.text}
                    style:--color-text-muted={pageInk?.muted}
                  >
                    <NotchPreview />
                  </div>
                {:else}
                  <Dashboard {editing} pageId={currentPageId} />
                {/if}

                {#if error}
                  <footer bind:this={footer}>Le moteur Tauri n'est pas joignable : {error}</footer>
                {/if}
              </main>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}
{#if docked}
  <DockedView />
{/if}

<style>
  /* Fermeture : l'application, réduite avec la fenêtre, s'efface sous la page de l'encoche. */
  .app-layer {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--app-bg);
  }

  .app-layer[data-morphing] {
    pointer-events: none;
    animation:
      morph-clip 900ms ease-in-out both,
      morph-out 300ms ease-in 800ms both;
  }

  /* Position de la page de l'encoche dans la fenêtre : l'application se découpe jusqu'à elle. */
  .app-layer[data-morphing][data-edge="left"] {
    --clip-end: inset(
      calc((100% - var(--panel-height)) / 2) calc(100% - var(--panel-width))
        calc((100% - var(--panel-height)) / 2) 0 round 18px
    );
  }

  .app-layer[data-morphing][data-edge="right"] {
    --clip-end: inset(
      calc((100% - var(--panel-height)) / 2) 0 calc((100% - var(--panel-height)) / 2)
        calc(100% - var(--panel-width)) round 18px
    );
  }

  .app-layer[data-morphing][data-edge="top"] {
    --clip-end: inset(
      0 calc((100% - var(--panel-width)) / 2) calc(100% - var(--panel-height))
        calc((100% - var(--panel-width)) / 2) round 18px
    );
  }

  .app-layer[data-morphing][data-edge="bottom"] {
    --clip-end: inset(
      calc(100% - var(--panel-height)) calc((100% - var(--panel-width)) / 2) 0
        calc((100% - var(--panel-width)) / 2) round 18px
    );
  }

  @keyframes morph-clip {
    from {
      clip-path: inset(0 round 0);
    }
    to {
      clip-path: var(--clip-end, inset(0 round 0));
    }
  }

  @keyframes morph-out {
    from {
      opacity: 1;
    }
    to {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .app-layer[data-morphing] {
      animation: none;
      opacity: 0;
    }
  }

  .dock-refused {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin: 0;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--color-border);
    background: var(--color-surface);
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .dock-refused button {
    flex-shrink: 0;
    margin-left: auto;
    padding: 0.2rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text);
    cursor: pointer;
  }

  .window {
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  .body > :global(.rail) {
    margin: var(--tile-gap) 0 var(--tile-gap) var(--tile-gap);
  }

  .column {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .content {
    flex: 1;
    min-width: 0;
    overflow: auto;
  }

  .notch-page {
    padding: var(--tile-gap);
    background: var(--notch-page-fill, transparent);
  }

  main {
    display: flex;
    flex-direction: column;
    min-height: 100%;
  }

  footer {
    margin-top: auto;
    padding: 0.5rem var(--tile-gap);
    color: var(--color-text-muted);
    font-size: 0.75rem;
  }
</style>
