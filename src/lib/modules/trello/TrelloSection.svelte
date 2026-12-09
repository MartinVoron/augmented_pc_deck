<!--
  Paramètres Tickets assignés : connexion avec une clé et un jeton Trello, compte
  connecté, déconnexion. Les deux valeurs partent directement au Rust, qui les vérifie
  puis les range dans le magasin de jetons du système ; l'interface ne les revoit jamais.
-->
<script lang="ts">
  import { ExternalLink } from "@lucide/svelte";
  import { openInBrowser } from "../../browser";
  import AccountSection from "../settings/AccountSection.svelte";
  import RefreshMinutesField from "../settings/RefreshMinutesField.svelte";
  import { settings, updateSettings } from "../settings/state.svelte";
  import {
    clampRefreshMinutes,
    connectTrello,
    disconnectTrello,
    getTrelloAccount,
    KEY_URL,
    type TrelloAccount,
  } from ".";

  let key = $state("");
  let token = $state("");
  let busy = $state(false);
  let error = $state("");

  async function connect(event: SubmitEvent, connected: (account: TrelloAccount) => void) {
    event.preventDefault();
    if (!key.trim() || !token.trim()) return;
    busy = true;
    try {
      connected(await connectTrello(key, token));
      key = "";
      token = "";
      error = "";
    } catch (e) {
      error = (e as Error).message;
    } finally {
      busy = false;
    }
  }

  function open(url: string) {
    openInBrowser(url).catch((e: Error) => (error = e.message));
  }

  let refreshMinutes = $derived(clampRefreshMinutes(settings.config?.trello?.refreshMinutes));

  function setRefreshMinutes(value: number) {
    const minutes = clampRefreshMinutes(value);
    void updateSettings(
      (config) => (config.trello = { ...config.trello, refreshMinutes: minutes }),
    );
  }
</script>

<AccountSection load={getTrelloAccount} disconnect={disconnectTrello} bind:error>
  {#snippet summary(account: TrelloAccount)}
    <div class="who">
      <strong>{account.fullName ?? account.username}</strong>
      <span class="hint">Connecté en tant que @{account.username}</span>
    </div>
  {/snippet}

  {#snippet form(connected: (account: TrelloAccount) => void)}
    <form onsubmit={(event) => connect(event, connected)}>
      <p class="hint">
        Sur la page de Trello, copiez la clé API, puis créez un jeton et collez-les ici. Ils sont
        gardés dans le coffre du système (Gestionnaire d'identification sous Windows, trousseau sous
        Linux), jamais dans un fichier.
      </p>
      <button type="button" class="link" onclick={() => open(KEY_URL)}>
        <ExternalLink size={14} /> Obtenir la clé et le jeton sur Trello
      </button>
      <label>
        <span>Clé API</span>
        <input type="password" autocomplete="off" spellcheck="false" bind:value={key} />
      </label>
      <label>
        <span>Jeton</span>
        <input type="password" autocomplete="off" spellcheck="false" bind:value={token} />
      </label>
      <div class="actions">
        <button type="submit" class="key primary" disabled={busy || !key.trim() || !token.trim()}>
          {busy ? "Vérification…" : "Se connecter"}
        </button>
      </div>
    </form>
  {/snippet}
</AccountSection>

<h3 class="spaced">Cartes</h3>
<RefreshMinutesField minutes={refreshMinutes} onchange={setRefreshMinutes} />
<p class="hint">Une actualisation fait une seule requête vers Trello.</p>

<style>
  h3 {
    margin: 0 0 0.5rem;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  .spaced {
    margin-top: 1.5rem;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }

  input {
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }

  .who {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }

  button:not(.key) {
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

  .link {
    align-self: flex-start;
    border: none;
    padding: 0;
    color: var(--color-accent);
  }

  .hint {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }
</style>
