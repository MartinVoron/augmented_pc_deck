<!--
  Rail des pages, collé à un bord : à gauche ou à droite il est vertical (icône et
  nom de chaque page), en haut ou en bas il est horizontal et fin (icônes seules).
  - Un clic sur une page l'affiche ; les flèches passent d'une page à l'autre.
  - Avec une seule page, la liste se cache (sauf en mode édition).
  - En mode édition : nombre de tuiles par page et bouton « Nouvelle page ».
  - `thin` : rail vertical fin, en icônes seules (panneau de l'encoche).
  - `actions` : boutons placés au bout du rail (disposition, paramètres, Détacher…).
  - La pastille de la page active glisse d'une page à l'autre (ressort, transform seul).
-->
<script lang="ts">
  import { PanelTop, Plus } from "@lucide/svelte";
  import { tick, type Snippet } from "svelte";
  import logoClair from "../assets/logo-08-clair.svg?url";
  import logoSombre from "../assets/logo-08-sombre.svg?url";
  import type { RailEdge } from "../dock";
  import { pageToShow, sanitizePages } from "../grid/layout";
  import { pageColor, pageInitials } from "../grid/pages";
  import { settings } from "../modules/settings/state.svelte";
  import NewPageDialog from "./NewPageDialog.svelte";

  let {
    edge,
    currentId,
    editing = false,
    thin = false,
    onselect,
    actions,
  }: {
    edge: RailEdge;
    currentId: string;
    editing?: boolean;
    thin?: boolean;
    onselect: (id: string) => void;
    actions?: Snippet;
  } = $props();

  let pages = $derived(sanitizePages(settings.config?.layout.pages));
  let current = $derived(pageToShow(pages, currentId));
  let vertical = $derived(edge === "left" || edge === "right");
  /** Icônes seules : rail horizontal, ou vertical fin. */
  let compact = $derived(!vertical || thin);
  let creating = $state(false);

  $effect(() => {
    if (!editing) creating = false;
  });

  /** Liste des pages, et place de la pastille sous la page active. */
  let list = $state<HTMLElement>();
  let pill = $state<{ x: number; y: number; width: number; height: number } | null>(null);
  /** La pastille glisse seulement une fois posée : pas de glissement depuis le coin. */
  let pillReady = $state(false);

  /** La liste défile : un fondu marque le bord où des pages sont cachées. */
  let fadeStart = $state(false);
  let fadeEnd = $state(false);

  /** Largeur du fondu, en pixels : la page active est ramenée au-delà. */
  const FADE = 16;

  function updateFades() {
    if (!list) return;
    const [scrolled, size, total] = vertical
      ? [list.scrollTop, list.clientHeight, list.scrollHeight]
      : [list.scrollLeft, list.clientWidth, list.scrollWidth];
    fadeStart = scrolled > 0.5;
    fadeEnd = scrolled + size < total - 0.5;
  }

  /** Fait défiler la liste pour que l'onglet soit entièrement visible, hors des fondus. */
  function reveal(tab: HTMLElement) {
    if (!list || tab.offsetWidth === 0) return;
    const box = list.getBoundingClientRect();
    const item = tab.getBoundingClientRect();
    const [start, end, itemStart, itemEnd] = vertical
      ? [box.top, box.bottom, item.top, item.bottom]
      : [box.left, box.right, item.left, item.right];
    let delta = 0;
    if (itemStart < start + FADE) delta = itemStart - start - FADE;
    else if (itemEnd > end - FADE) delta = itemEnd - end + FADE;
    if (Math.abs(delta) < 0.5) return;
    if (vertical) list.scrollTop += delta;
    else list.scrollLeft += delta;
  }

  $effect(() => {
    const id = current.id;
    void editing;
    void compact;
    void pages.length;
    if (!list) return;
    const measure = () => {
      const tab = document.getElementById(`tab-${id}`);
      if (!list || !tab || tab.offsetWidth === 0) return;
      // Position au demi-pixel près (offsetTop arrondit) : à 125 % ou 150 %, la
      // pastille arrondie dépassait de l'onglet.
      const box = list.getBoundingClientRect();
      const item = tab.getBoundingClientRect();
      pill = {
        x: item.left - box.left - list.clientLeft + list.scrollLeft,
        y: item.top - box.top - list.clientTop + list.scrollTop,
        width: item.width,
        height: item.height,
      };
      requestAnimationFrame(() => (pillReady = true));
      updateFades();
    };
    void tick().then(() => {
      const tab = document.getElementById(`tab-${id}`);
      if (tab) reveal(tab);
      measure();
    });
    // La taille du rail change (fenêtre redimensionnée, nom de page) : on remesure.
    if (typeof ResizeObserver !== "function") return;
    // Mesure au cadre suivant, comme pour la grille : pas de boucle avec la mise en page.
    let pending = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(measure);
    });
    observer.observe(list);
    return () => {
      cancelAnimationFrame(pending);
      observer.disconnect();
    };
  });

  /** Flèches pour passer d'une page à l'autre, dans les deux sens du rail. */
  function onkeydown(event: KeyboardEvent) {
    const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
    const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
    if (!back && !forward) return;
    const next = pages[pages.indexOf(current) + (back ? -1 : 1)];
    if (!next) return;
    event.preventDefault();
    onselect(next.id);
    void tick().then(() => document.getElementById(`tab-${next.id}`)?.focus());
  }
</script>

<nav class="rail" data-edge={edge} data-compact={compact || undefined} aria-label="Pages">
  {#if editing || pages.length > 1}
    <div
      bind:this={list}
      class="pages"
      data-pill={pill ? "" : undefined}
      data-fade-start={fadeStart || undefined}
      data-fade-end={fadeEnd || undefined}
      onscroll={updateFades}
      role="tablist"
      aria-label="Pages de tuiles"
      aria-orientation={vertical ? "vertical" : "horizontal"}
      tabindex="-1"
      {onkeydown}
    >
      {#if pill}
        <span
          class="pill"
          data-ready={pillReady || undefined}
          aria-hidden="true"
          style:width="{pill.width}px"
          style:height="{pill.height}px"
          style:transform="translate({pill.x}px, {pill.y}px)"
        ></span>
      {/if}
      {#each pages as page (page.id)}
        <button
          type="button"
          role="tab"
          id="tab-{page.id}"
          aria-selected={page.id === current.id}
          tabindex={page.id === current.id ? 0 : -1}
          title={compact ? page.name : undefined}
          onclick={() => onselect(page.id)}
        >
          <span class="glyph" style:--page-color={pageColor(page)} aria-hidden="true">
            {#if page.home}<span class="logo">
                <img class="logo-sombre" src={logoSombre} alt="" /><img
                  class="logo-clair"
                  src={logoClair}
                  alt=""
                />
              </span>{:else if page.notch}<PanelTop size={16} />{:else}{pageInitials(
                page.name,
              )}{/if}
          </span>
          <span class="label">{page.name}</span>
          {#if editing}<span class="count">{page.tiles.length}</span>{/if}
        </button>
      {/each}
      {#if editing}
        <button
          type="button"
          class="add"
          aria-label="Nouvelle page"
          title="Nouvelle page"
          onclick={() => (creating = true)}
        >
          <span class="glyph" aria-hidden="true"><Plus size={16} /></span>
          {#if !compact}<span class="label" aria-hidden="true">Ajouter</span>{/if}
        </button>
      {/if}
    </div>
  {/if}
  {#if actions}
    <div class="actions">{@render actions()}</div>
  {/if}
</nav>

{#if creating}
  <NewPageDialog
    onclose={() => (creating = false)}
    oncreate={(id) => {
      creating = false;
      onselect(id);
    }}
  />
{/if}

<style>
  .rail {
    display: flex;
    gap: 0.5rem;
    flex-shrink: 0;
    min-width: 0;
    min-height: 0;
    padding: var(--tabs-padding);
    border-radius: var(--rail-radius);
    background: var(--tabs-bg);
  }

  [data-edge="left"],
  [data-edge="right"] {
    flex-direction: column;
    width: var(--rail-width);
  }

  [data-edge="left"][data-compact],
  [data-edge="right"][data-compact] {
    align-items: center;
    width: var(--rail-thickness);
  }

  :is([data-edge="top"], [data-edge="top-left"], [data-edge="top-right"]),
  :is([data-edge="bottom"], [data-edge="bottom-left"], [data-edge="bottom-right"]) {
    align-items: center;
    height: var(--rail-thickness);
  }

  .pages {
    position: relative;
    display: flex;
    flex: 1;
    gap: 0.25rem;
    min-width: 0;
    min-height: 0;
    overflow: auto;
    scrollbar-width: none;
  }

  [data-edge="left"] .pages,
  [data-edge="right"] .pages {
    flex-direction: column;
  }

  /* Trop de pages pour la place : la liste défile sans barre. Un fondu remplace la
     coupe nette contre le bord du rail ou ses boutons. */
  .pages[data-fade-start],
  .pages[data-fade-end] {
    --fade-size: 16px;
    mask-image: linear-gradient(
      var(--fade-direction, to right),
      var(--fade-start),
      #000 var(--fade-size),
      #000 calc(100% - var(--fade-size)),
      var(--fade-end)
    );
  }

  .pages {
    --fade-start: #000;
    --fade-end: #000;
  }

  .pages[data-fade-start] {
    --fade-start: transparent;
  }

  .pages[data-fade-end] {
    --fade-end: transparent;
  }

  [data-edge="left"] .pages,
  [data-edge="right"] .pages {
    --fade-direction: to bottom;
  }

  .actions {
    display: flex;
    gap: 0.25rem;
    margin-left: auto;
  }

  [data-edge="left"] .actions,
  [data-edge="right"] .actions {
    flex-direction: column;
    margin: auto 0 0;
  }

  /* Boutons du rail, ceux des pages comme ceux passés dans `actions`. */
  .rail :global(button) {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.2rem;
    flex-shrink: 0;
    min-width: 0;
    padding: 0.4rem 0.2rem;
    border: 1px solid transparent;
    border-radius: calc(var(--rail-radius) - var(--tabs-padding));
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 0.68rem;
    line-height: 1.1;
    cursor: pointer;
  }

  [data-compact] :global(button) {
    width: calc(var(--rail-thickness) - 2 * var(--tabs-padding));
    height: calc(var(--rail-thickness) - 2 * var(--tabs-padding));
    padding: 0;
    border-radius: 999px;
  }

  .rail :global(button:hover) {
    background: var(--tab-hover-bg);
    color: var(--color-text);
  }

  .rail :global(button:focus-visible) {
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
  }

  .rail :global(button[aria-pressed="true"]) {
    border-color: var(--color-accent);
    color: var(--color-text);
  }

  [role="tab"][aria-selected="true"] {
    border-color: var(--tab-active-border);
    background: var(--tab-active-bg);
    box-shadow: var(--tab-active-shadow);
    color: var(--tab-active-color);
    font-weight: 600;
  }

  [role="tab"][aria-selected="true"]:hover {
    background: var(--tab-active-bg);
    color: var(--tab-active-color);
  }

  /* Pastille de la page active, sous les boutons : elle glisse d'une page à l'autre.
     Tant qu'elle n'est pas mesurée, l'onglet actif garde son propre fond. */
  .pill {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 0;
    border: 1px solid var(--tab-active-border);
    border-radius: calc(var(--rail-radius) - var(--tabs-padding));
    background: var(--tab-active-bg);
    box-shadow: var(--tab-active-shadow);
    pointer-events: none;
  }

  [data-compact] .pill {
    border-radius: 999px;
  }

  .pill[data-ready] {
    transition: transform var(--duration-move) var(--spring);
  }

  .pages > :global(button) {
    z-index: 1;
  }

  [data-pill] [role="tab"][aria-selected="true"],
  [data-pill] [role="tab"][aria-selected="true"]:hover {
    border-color: transparent;
    background: transparent;
    box-shadow: none;
  }

  .glyph {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.25rem;
    height: 1.25rem;
    color: var(--page-color);
    font-size: 0.8rem;
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  .logo {
    display: inline-flex;
    width: 1.25rem;
    height: 1.25rem;
  }

  .logo img {
    display: none;
    width: 100%;
    height: 100%;
  }

  .logo .logo-sombre {
    display: block;
  }

  :global(:root[data-scheme="light"]) .logo .logo-sombre {
    display: none;
  }

  :global(:root[data-scheme="light"]) .logo .logo-clair {
    display: block;
  }

  .label {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Icônes seules : le nom reste lu par les lecteurs d'écran (y compris les boutons
     passés dans `actions`, dont le texte n'est pas dans ce composant). */
  [data-compact] :global(.label) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .count {
    position: absolute;
    top: 0.1rem;
    right: 0.1rem;
    min-width: 1rem;
    padding: 0 0.25rem;
    border-radius: 999px;
    background: var(--color-bg);
    color: var(--color-text-muted);
    font-size: 0.6rem;
    font-weight: 400;
  }

  .pages .add {
    border: 1px dashed var(--color-border);
  }
</style>
