<!--
  Raccourci clavier global qui ouvre ou replie l'encoche (section Fenêtre).
  Un clic sur le raccourci attend les nouvelles touches ; Échap annule. Le Rust dit
  s'il a pu le prendre : déjà pris par une autre application, ou impossible sous
  Wayland (le bureau doit alors lancer une commande).
-->
<script lang="ts">
  import { logError } from "../../logging";
  import {
    DEFAULT_SHORTCUT,
    getShortcutStatus,
    shortcutFromEvent,
    shortcutKeys,
    type ShortcutStatus,
  } from "../../shortcut";
  import { settings, updateSettings } from "./state.svelte";

  let status = $state<ShortcutStatus | null>(null);
  let recording = $state(false);
  /** Touches qui viennent d'être retenues : leur relâchement ne doit pas cliquer. */
  let captured = false;

  let current = $derived(settings.config?.window.toggleShortcut ?? DEFAULT_SHORTCUT);
  let unavailable = $derived(status?.state === "unavailable");

  async function refresh() {
    try {
      status = await getShortcutStatus();
    } catch (e) {
      void logError("raccourci", e);
    }
  }

  void refresh();

  async function save(shortcut: string) {
    recording = false;
    await updateSettings((config) => (config.window.toggleShortcut = shortcut));
    await refresh();
  }

  function onkeydown(event: KeyboardEvent) {
    if (!recording) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      recording = false;
      return;
    }
    const shortcut = shortcutFromEvent(event);
    if (!shortcut) return;
    captured = true;
    void save(shortcut);
  }

  // Espace « clique » un bouton au relâchement : pas après un raccourci retenu.
  function onkeyup(event: KeyboardEvent) {
    if (!captured) return;
    captured = false;
    event.preventDefault();
  }
</script>

<div class="field">
  <span id="shortcut-label">Raccourci pour ouvrir l'encoche</span>
  <button
    type="button"
    id="shortcut-button"
    class="key small"
    aria-labelledby="shortcut-label shortcut-button"
    aria-describedby="shortcut-hint"
    aria-pressed={recording}
    disabled={unavailable}
    onclick={() => (recording = !recording)}
    onblur={() => (recording = false)}
    {onkeydown}
    {onkeyup}
  >
    {#if recording}
      Appuyez sur les touches…
    {:else if current}
      {#each shortcutKeys(current) as key, index (index)}
        {#if index > 0}<span aria-hidden="true">+</span>{/if}<kbd>{key}</kbd>
      {/each}
    {:else}
      Aucun
    {/if}
  </button>
</div>
{#if !unavailable}
  <div class="row">
    {#if current !== DEFAULT_SHORTCUT}
      <button type="button" class="key small" onclick={() => save(DEFAULT_SHORTCUT)}>
        Remettre Ctrl + Alt + Espace
      </button>
    {/if}
    {#if current}
      <button type="button" class="key small" onclick={() => save("")}>Aucun raccourci</button>
    {/if}
  </div>
{/if}

{#if status?.state === "taken"}
  <p class="hint" role="alert">
    Ce raccourci est déjà pris par une autre application. Choisissez-en un autre.
  </p>
{:else if status?.state === "invalid"}
  <p class="hint" role="alert">Ce raccourci n'est pas reconnu. Choisissez-en un autre.</p>
{:else if unavailable}
  <p class="hint" id="shortcut-hint">
    Sous Wayland (COSMIC, GNOME…), une application ne peut pas prendre de raccourci global. Créez un
    raccourci personnalisé dans les réglages du clavier de votre bureau, qui lance :
  </p>
  <code class="command">{status?.command}</code>
{:else}
  <p class="hint" id="shortcut-hint">
    Il ouvre l'encoche même sans la souris ; le refaire, Échap ou un clic ailleurs la replie. En
    fenêtre normale, il affiche ou masque la fenêtre.
  </p>
{/if}

<style>
  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.5rem 0;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0 0 0.5rem;
  }

  button[aria-pressed="true"] {
    color: var(--color-accent);
  }

  kbd {
    font: inherit;
    font-weight: 600;
  }

  button span {
    margin: 0 0.25rem;
    color: var(--color-text-muted);
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }

  .command {
    display: block;
    margin-top: 0.5rem;
    overflow-wrap: anywhere;
    user-select: all;
  }
</style>
