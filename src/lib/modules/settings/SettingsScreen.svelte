<!--
  Écran des paramètres : « Général », « Profils », « Apparence », puis une section par module
  qui déclare des réglages dans le registre des tuiles.
  Chaque changement est enregistré et appliqué tout de suite.
-->
<script lang="ts">
  import { Layers, Palette, Settings, X } from "@lucide/svelte";
  import type { Component } from "svelte";
  import { TILE_KINDS, TILES } from "../../grid/registry";
  import { popFrom } from "../../transitions";
  import AppearanceSection from "./AppearanceSection.svelte";
  import GeneralSection from "./GeneralSection.svelte";
  import ProfilesSection from "./ProfilesSection.svelte";
  import { settings } from "./state.svelte";
  import { settingsScreen } from "../../navigation/settingsScreen.svelte";

  let { onclose }: { onclose: () => void } = $props();

  /** Bouton Paramètres qui a ouvert l'écran : l'écran naît de lui. La fermeture est
      immédiate, pour que les tuiles reviennent sans attendre. */
  const opener = document.activeElement;

  /** Sections fixes, puis une par module qui déclare des réglages dans le registre. */
  const sections: { id: string; label: string; icon: Component; content: Component }[] = [
    { id: "general", label: "Général", icon: Settings, content: GeneralSection },
    { id: "profiles", label: "Profils", icon: Layers, content: ProfilesSection },
    { id: "appearance", label: "Apparence", icon: Palette, content: AppearanceSection },
    ...TILE_KINDS.flatMap((kind) => {
      const { title, icon, Settings: content } = TILES[kind];
      return content ? [{ id: kind, label: title, icon, content }] : [];
    }),
  ];

  // Section demandée à l'ouverture (rail : « Général », tuile déconnectée : son compte).
  let current = $state(
    sections.some((s) => s.id === settingsScreen.section) ? settingsScreen.section : "general",
  );
  let section = $derived(sections.find((s) => s.id === current)!);
</script>

<div class="screen" in:popFrom|global={{ from: opener }}>
  <header>
    <h1>Paramètres</h1>
    <button type="button" class="close" aria-label="Fermer les paramètres" onclick={onclose}>
      <X size={20} />
    </button>
  </header>

  <div class="body">
    <nav aria-label="Sections des paramètres">
      {#each sections as item (item.id)}
        <button
          type="button"
          class:active={item.id === current}
          aria-current={item.id === current ? "page" : undefined}
          onclick={() => (current = item.id)}
        >
          <item.icon size={16} />
          {item.label}
        </button>
      {/each}
    </nav>

    <section aria-labelledby="section-title" class="pane">
      <div class="page">
        <h2 id="section-title">{section.label}</h2>
        {#if settings.error}
          <p class="error" role="alert">{settings.error}</p>
        {/if}

        <section.content />
      </div>
    </section>
  </div>
</div>

<style>
  /* Hauteur de la zone visible : seule la section défile, le menu et le titre restent fixes. */
  .screen {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }

  header {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem var(--tile-gap);
    border-bottom: 1px solid var(--color-border);
  }

  h1 {
    margin: 0;
    font-size: 1.1rem;
  }

  h2 {
    margin: 0 0 1rem;
    font-size: 1.25rem;
  }

  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  nav {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    width: 12rem;
    flex-shrink: 0;
    overflow-y: auto;
    padding: 0.75rem;
    border-right: 1px solid var(--color-border);
  }

  nav button {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.6rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--color-text-muted);
    font: inherit;
    font-size: 0.9rem;
    text-align: left;
    cursor: pointer;
  }

  nav button:hover {
    background: var(--color-surface-hover);
    color: var(--color-text);
  }

  nav button.active {
    background: var(--color-surface);
    color: var(--color-text);
  }

  /* Le défilement part du bord droit de la fenêtre ; le contenu reste limité en largeur. */
  .pane {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow-y: auto;
  }

  .page {
    max-width: 40rem;
    padding: 1rem 1.5rem;
  }

  .close {
    display: inline-flex;
    padding: 0.25rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--color-text-muted);
    cursor: pointer;
  }

  .close:hover {
    background: var(--color-surface-hover);
    color: var(--color-text);
  }

  .error {
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: var(--color-danger-bg);
    color: var(--color-danger-text);
  }

  /* Fenêtre étroite : la liste des sections passe au-dessus. */
  @media (max-width: 640px) {
    .body {
      flex-direction: column;
    }

    nav {
      flex-direction: row;
      flex-wrap: wrap;
      width: auto;
      flex-shrink: 0;
      border-right: none;
      border-bottom: 1px solid var(--color-border);
    }
  }
</style>
