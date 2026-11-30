<!--
  Coque d'une section de compte dans les paramètres (GitHub, Gmail…) : vérifie le compte
  au chargement, l'affiche avec un bouton de déconnexion confirmée, ou montre le
  formulaire de connexion propre au module. Le module fournit :
  - `summary` : qui est connecté ;
  - `form` : le formulaire, qui appelle `connected(compte)` une fois connecté ;
  - `actions`, `details` (facultatifs) : boutons en plus, et ce qui suit le compte.
-->
<script lang="ts" generics="A">
  import { LogOut } from "@lucide/svelte";
  import type { Snippet } from "svelte";

  interface Props {
    /** Compte connecté, ou `null` s'il n'y en a pas. */
    load: () => Promise<A | null>;
    disconnect: () => Promise<void>;
    summary: Snippet<[A]>;
    form: Snippet<[(account: A) => void]>;
    actions?: Snippet<[(account: A) => void]>;
    details?: Snippet<[A]>;
    /** Dernière erreur, affichée sous la section ; le module peut l'écrire. */
    error?: string;
  }

  let {
    load,
    disconnect,
    summary,
    form,
    actions,
    details,
    error = $bindable(""),
  }: Props = $props();

  /** `undefined` : vérification en cours ; `null` : aucun compte connecté. */
  let account = $state<A | null | undefined>(undefined);
  let confirming = $state(false);

  function connected(value: A) {
    account = value;
  }

  async function check() {
    try {
      account = await load();
    } catch (e) {
      // Compte refusé (jeton révoqué, expiré) : on propose de se reconnecter.
      account = null;
      error = (e as Error).message;
    }
  }

  async function confirmDisconnect() {
    confirming = false;
    try {
      await disconnect();
      account = null;
      error = "";
    } catch (e) {
      error = (e as Error).message;
    }
  }

  $effect(() => {
    void check();
  });
</script>

<h3>Connexion</h3>

{#if account === undefined}
  <p class="hint">Vérification du compte…</p>
{:else if account !== null}
  <div class="account">
    {@render summary(account)}
    {#if confirming}
      <span class="actions">
        <button type="button" onclick={() => (confirming = false)}>Annuler</button>
        <button type="button" class="danger" onclick={confirmDisconnect}>Confirmer</button>
      </span>
    {:else}
      <span class="actions">
        {@render actions?.(connected)}
        <button type="button" class="danger" onclick={() => (confirming = true)}>
          <LogOut size={14} /> Se déconnecter
        </button>
      </span>
    {/if}
  </div>
  {@render details?.(account)}
{:else}
  {@render form(connected)}
{/if}

{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  h3 {
    margin: 0 0 0.5rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  .account {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    background: transparent;
    color: var(--color-text);
    font: inherit;
    cursor: pointer;
  }

  .danger {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }

  .error {
    margin: 0.5rem 0 0;
    padding: 0.4rem 0.6rem;
    border-radius: 0.5rem;
    background: var(--color-danger-bg);
    color: var(--color-danger-text);
    font-size: 0.875rem;
  }
</style>
