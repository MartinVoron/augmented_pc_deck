<!-- Sous-page « Pages » : couleur de l'icône de chaque page dans le rail. -->
<script lang="ts">
  import { sanitizePages } from "../../grid/layout";
  import { pageColor, pageColorHex } from "../../grid/pages";
  import { settings, updateSettings } from "./state.svelte";

  let pages = $derived(sanitizePages(settings.config?.layout.pages));

  /** Couleur enregistrée d'une page ; `undefined` revient à celle du thème. */
  function changeColor(id: string, color: string | undefined): Promise<void> {
    return updateSettings((config) => {
      config.layout.pages = config.layout.pages.map((page) => {
        if (page.id !== id) return page;
        const next = { ...page, color };
        if (color === undefined) delete next.color;
        return next;
      });
    });
  }

  /** Remet toutes les pages à la couleur du thème. */
  function resetAll(): Promise<void> {
    return updateSettings((config) => {
      config.layout.pages = config.layout.pages.map((page) => {
        const next = { ...page };
        delete next.color;
        return next;
      });
    });
  }
</script>

{#if settings.config}
  <h3>Icônes du rail</h3>
  {#each pages as page (page.id)}
    <div class="row">
      <span class="name">{page.name}</span>
      <input
        type="color"
        aria-label="Couleur de l'icône : {page.name}"
        value={pageColorHex(page)}
        onchange={(event) => changeColor(page.id, event.currentTarget.value)}
      />
      <button
        type="button"
        class="key small"
        disabled={page.color === undefined}
        onclick={() => changeColor(page.id, undefined)}
      >
        Défaut
      </button>
      <span class="swatch" style:background={pageColor(page)} aria-hidden="true"></span>
    </div>
  {/each}
  <p class="hint">
    Chaque page a sa couleur dans le rail. « Défaut » reprend une couleur du thème.
  </p>

  <div class="reset">
    <button type="button" class="key" onclick={resetAll}>Réinitialiser</button>
  </div>
{/if}

<style>
  h3 {
    margin: 0 0 0.25rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.4rem 0;
    font-size: 0.875rem;
  }

  .name {
    flex: 1;
  }

  .swatch {
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
  }

  input[type="color"] {
    width: 2.25rem;
    height: 1.75rem;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .reset {
    margin-top: 1rem;
  }
</style>
