<!-- Section « Apparence » : quatre sous-pages, Thème, Tuiles, Boutons et Pages (icônes du rail). -->
<script lang="ts">
  import AppearanceButtons from "./AppearanceButtons.svelte";
  import AppearancePages from "./AppearancePages.svelte";
  import AppearancePresets from "./AppearancePresets.svelte";
  import AppearanceTheme from "./AppearanceTheme.svelte";
  import AppearanceTiles from "./AppearanceTiles.svelte";

  type Page = "theme" | "tiles" | "buttons" | "pages";

  const PAGES: { id: Page; label: string }[] = [
    { id: "theme", label: "Thème" },
    { id: "tiles", label: "Tuiles" },
    { id: "buttons", label: "Boutons" },
    { id: "pages", label: "Pages" },
  ];

  let page: Page = $state("theme");
</script>

<nav class="pages" aria-label="Sous-pages d'apparence">
  {#each PAGES as item (item.id)}
    <button
      type="button"
      class:active={item.id === page}
      aria-current={item.id === page ? "page" : undefined}
      onclick={() => (page = item.id)}
    >
      {item.label}
    </button>
  {/each}
</nav>

{#if page === "theme"}
  <AppearanceTheme />
{:else if page === "tiles"}
  <AppearanceTiles />
{:else if page === "buttons"}
  <AppearanceButtons />
{:else}
  <AppearancePages />
{/if}

<AppearancePresets />

<style>
  .pages {
    display: flex;
    gap: 0.25rem;
    margin-bottom: 1rem;
    padding: 0.25rem;
    width: fit-content;
    border-radius: var(--tabs-radius);
    background: var(--tabs-bg);
  }

  .pages button {
    padding: 0.3rem 0.9rem;
    border: none;
    border-radius: var(--tab-radius);
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 0.875rem;
    cursor: pointer;
  }

  .pages button:hover {
    background: var(--tab-hover-bg);
    color: var(--color-text);
  }

  .pages button.active {
    background: var(--tab-active-bg);
    color: var(--tab-active-color);
  }
</style>
