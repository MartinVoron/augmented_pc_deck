<!--
  Fenêtre de dialogue commune : voile, titre, bouton « Fermer », Échap, et focus
  gardé dans la fenêtre puis rendu au bouton qui l'a ouverte.
  La fenêtre naît de ce bouton (popFrom) ou glisse depuis le bord droit (slideFrom).
  Placée dans <body> (portal) : une tuile du thème Verre ne la retient pas.
-->
<script lang="ts">
  import { X } from "@lucide/svelte";
  import { onMount, tick, type Snippet } from "svelte";
  import { portal } from "../actions/portal";
  import { fade, popFrom, slideFrom } from "../transitions";

  let {
    title,
    onclose,
    onescape,
    width = "26rem",
    placement = "center",
    headerExtra,
    children,
  }: {
    title: string;
    onclose: () => void;
    /** Échap : ferme par défaut. Un dialogue peut d'abord annuler une confirmation. */
    onescape?: () => void;
    /** Largeur maximale de la fenêtre. */
    width?: string;
    /** Au centre, ou en panneau collé au bord droit. */
    placement?: "center" | "right";
    /** Contenu ajouté dans l'en-tête, entre le titre et « Fermer » (une recherche…). */
    headerExtra?: Snippet;
    children: Snippet;
  } = $props();

  /** Bouton qui a ouvert la fenêtre : elle naît de lui et lui rend le focus. */
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const titleId = `dialog-title-${Math.random().toString(36).slice(2, 10)}`;
  let dialog: HTMLElement | undefined = $state();

  const FOCUSABLE =
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

  function focusable(): HTMLElement[] {
    return dialog ? [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)] : [];
  }

  onMount(() => {
    // Après le déplacement dans <body> (portal), qui fait perdre le focus : le champ
    // `autofocus` le reprend, sinon la fenêtre elle-même.
    void tick().then(() => {
      const target = dialog?.querySelector<HTMLElement>("[autofocus]") ?? dialog;
      target?.focus();
    });
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      (onescape ?? onclose)();
      return;
    }
    if (event.key !== "Tab") return;
    // Tab tourne dans la fenêtre au lieu de repartir dans l'interface derrière le voile.
    const items = focusable();
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const inside = dialog?.contains(document.activeElement);
    if (event.shiftKey && (document.activeElement === first || !inside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
      event.preventDefault();
      first.focus();
    }
  }
</script>

<svelte:window {onkeydown} />

<div class="backdrop" data-placement={placement} use:portal transition:fade|global>
  {#if placement === "right"}
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
      style:--dialog-width={width}
      bind:this={dialog}
      transition:slideFrom|global={{ edge: "right" }}
    >
      {@render content()}
    </div>
  {:else}
    <div
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
      style:--dialog-width={width}
      bind:this={dialog}
      transition:popFrom|global={{ from: opener }}
    >
      {@render content()}
    </div>
  {/if}
</div>

{#snippet content()}
  <header>
    <h2 id={titleId}>{title}</h2>
    {@render headerExtra?.()}
    <button type="button" class="close" aria-label="Fermer" onclick={onclose}>
      <X size={18} />
    </button>
  </header>
  {@render children()}
{/snippet}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 10;
    display: grid;
    place-items: center;
    padding: 1rem;
    background: var(--dialog-scrim);
  }

  /* Panneau collé au bord droit, d'où il glisse. */
  .backdrop[data-placement="right"] {
    justify-items: end;
    align-items: stretch;
  }

  .dialog {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    width: min(var(--dialog-width), 100%);
    max-height: 100%;
    padding: 1rem;
    overflow: auto;
    border: 1px solid var(--color-border);
    border-radius: var(--tile-radius);
    background: var(--dialog-bg);
    color: var(--color-text);
    font-size: 0.875rem;
  }

  .dialog:focus {
    outline: none;
  }

  [data-placement="right"] .dialog {
    /* 100 % ne limiterait rien : la grille du fond n'a pas de hauteur fixée. */
    height: calc(100vh - 2rem);
  }

  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }

  h2 {
    margin: 0 auto 0 0;
    font-size: 1rem;
  }

  .close {
    display: inline-flex;
    padding: 0.25rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .close:hover {
    color: var(--color-text);
  }
</style>
