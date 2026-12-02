<!--
  Barre de titre de l'application, à la place de celle de Windows.
  - On la saisit pour déplacer la fenêtre, et un double-clic l'agrandit
    (attribut data-tauri-drag-region).
  - Deux petits ronds façon macOS, toujours en haut à droite, avec une ombre légère :
    - jaune : ramène l'application en encoche, au dernier bord utilisé
      (réglage window.lastDock, gauche par défaut) ;
    - rouge, dans le coin comme sous Windows : ferme (la fenêtre est masquée dans
      la zone de notification).
    Ronds pleins, sans symbole au survol.
-->
<script lang="ts">
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { logError } from "../logging";
  import { DOCK_EDGE_LABELS, type RailEdge } from "../dock";
  import { settings, updateSettings } from "../modules/settings/state.svelte";

  let { title = "Augmented PC Deck" }: { title?: string } = $props();

  function close() {
    try {
      getCurrentWindow()
        .close()
        .catch((e: unknown) => logError("barre de titre", e));
    } catch (e) {
      // Hors de Tauri (navigateur, tests) : la fenêtre n'existe pas.
      void logError("barre de titre", e);
    }
  }

  const EDGES: readonly RailEdge[] = ["top", "bottom", "left", "right"];

  // Dernier bord utilisé ; gauche si la configuration n'en a pas (ou pas encore chargée).
  const edge = $derived.by((): RailEdge => {
    const last = settings.config?.window.lastDock;
    return last && (EDGES as readonly string[]).includes(last) ? (last as RailEdge) : "left";
  });

  function dock() {
    const target = edge;
    updateSettings((config) => (config.window.dock = target)).catch((e: unknown) =>
      logError("barre de titre", e),
    );
  }
</script>

<header class="titlebar" data-tauri-drag-region>
  <span class="title" data-tauri-drag-region>{title}</span>
  <div class="dots">
    <button
      type="button"
      class="dot notch"
      aria-label="Revenir en encoche ({DOCK_EDGE_LABELS[edge].toLowerCase()})"
      title="Revenir en encoche"
      data-edge={edge}
      onclick={dock}
    ></button>
    <button
      type="button"
      class="dot close"
      aria-label="Fermer (masquer dans la zone de notification)"
      title="Fermer"
      onclick={close}
    ></button>
  </div>
</header>

<style>
  .titlebar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-shrink: 0;
    height: 2.25rem;
    padding: 0 0.75rem;
    background: var(--titlebar-bg);
    border-bottom: 1px solid var(--titlebar-border);
    user-select: none;
    -webkit-user-select: none;
  }

  .dots {
    display: flex;
    gap: 0.45rem;
  }

  .dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 0.65rem;
    height: 0.65rem;
    padding: 0;
    border: none;
    border-radius: 50%;
    box-shadow: var(--window-dot-shadow);
    cursor: pointer;
  }

  .close {
    background: #ff5f57;
  }

  .notch {
    background: #febc2e;
  }

  .dot:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .title {
    flex: 1;
    color: var(--color-text-muted);
    font-size: 0.8rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
