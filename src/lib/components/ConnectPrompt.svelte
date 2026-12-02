<!--
  Tuile d'un compte déconnecté (GitHub, Gmail) : un bouton ouvre directement la bonne
  section des paramètres. En encoche, l'écran des paramètres n'existe pas : seul le
  texte reste.
-->
<script lang="ts">
  import { LogIn } from "@lucide/svelte";
  import { dock } from "../dock/state.svelte";
  import { openSettings } from "../navigation/settingsScreen.svelte";

  let { service, section }: { service: string; section: string } = $props();
</script>

<div class="connect">
  {#if dock.edge === "none"}
    <p class="hint">Compte {service} non connecté.</p>
    <button type="button" class="key small primary" onclick={() => openSettings(section)}>
      <LogIn size={14} /> Se connecter
    </button>
  {:else}
    <p class="hint">Connectez votre compte dans Paramètres › {service}.</p>
  {/if}
</div>

<style>
  .connect {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.4rem;
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
  }
</style>
