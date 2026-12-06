<!-- Sous-page « Profils » : jeux de pages de la disposition, un seul actif à la fois. -->
<script lang="ts">
  import {
    createProfile,
    listProfiles,
    MAX_PROFILE_NAME,
    removeProfile,
    renameProfile,
    switchProfile,
  } from "../../grid/profiles";
  import { settings, updateSettings } from "./state.svelte";

  let profiles = $derived(settings.config ? listProfiles(settings.config.layout) : []);
  let newName = $state("");

  function create(): Promise<void> {
    const name = newName.trim();
    newName = "";
    return updateSettings((config) => {
      config.layout = createProfile(config.layout, name || "Nouveau profil");
    });
  }
</script>

{#if settings.config}
  <h3>Profils</h3>
  {#each profiles as profile (profile.id)}
    <div class="row">
      <input
        type="text"
        class="name"
        aria-label="Nom du profil"
        maxlength={MAX_PROFILE_NAME}
        value={profile.name}
        onchange={(event) =>
          updateSettings((config) => {
            config.layout = renameProfile(config.layout, profile.id, event.currentTarget.value);
          })}
      />
      {#if profile.active}
        <span class="badge">Actif</span>
      {:else}
        <button
          type="button"
          class="key small"
          onclick={() =>
            updateSettings((config) => {
              config.layout = switchProfile(config.layout, profile.id);
            })}
        >
          Activer
        </button>
      {/if}
      <button
        type="button"
        class="key small"
        disabled={profiles.length <= 1}
        onclick={() =>
          updateSettings((config) => {
            config.layout = removeProfile(config.layout, profile.id);
          })}
      >
        Supprimer
      </button>
    </div>
  {/each}

  <form
    class="new"
    onsubmit={(event) => {
      event.preventDefault();
      void create();
    }}
  >
    <input
      type="text"
      aria-label="Nom du nouveau profil"
      placeholder="Nom du profil"
      maxlength={MAX_PROFILE_NAME}
      bind:value={newName}
    />
    <button type="submit" class="key small primary">Créer</button>
  </form>
  <p class="hint">
    Un profil garde son jeu de pages : tuiles et page de l'encoche. Créer un profil copie le profil
    actif, puis l'active. Les autres profils restent rangés tant qu'ils ne sont pas activés.
  </p>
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

  .row,
  .new {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0;
    font-size: 0.875rem;
  }

  .name,
  .new input {
    flex: 1;
    min-width: 0;
    padding: 0.35rem 0.5rem;
    border: 1px solid var(--color-border);
    border-radius: 0.4rem;
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
  }

  .badge {
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: var(--color-accent);
    color: var(--color-bg);
    font-size: 0.75rem;
    font-weight: 600;
  }

  .new {
    margin-top: 0.5rem;
  }

  .hint {
    margin: 0.25rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }
</style>
