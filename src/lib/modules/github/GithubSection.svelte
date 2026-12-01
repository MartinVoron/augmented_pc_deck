<!--
  Paramètres GitHub : connexion avec un jeton personnel, compte connecté, déconnexion.
  Le jeton saisi part directement au Rust, qui le vérifie puis le range dans le
  magasin de jetons du système ; l'interface ne le revoit jamais.
-->
<script lang="ts">
  import { ExternalLink } from "@lucide/svelte";
  import { openInBrowser } from "../../browser";
  import AccountSection from "../settings/AccountSection.svelte";
  import RefreshMinutesField from "../settings/RefreshMinutesField.svelte";
  import { settings, updateSettings } from "../settings/state.svelte";
  import {
    clampRefreshMinutes,
    connectGithub,
    disconnectGithub,
    getGithubAccount,
    missingScopes,
    NEW_TOKEN_URL,
    type GithubAccount,
  } from ".";

  let token = $state("");
  let busy = $state(false);
  let error = $state("");

  async function connect(event: SubmitEvent, connected: (account: GithubAccount) => void) {
    event.preventDefault();
    if (!token.trim()) return;
    busy = true;
    try {
      connected(await connectGithub(token));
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

  let refreshMinutes = $derived(clampRefreshMinutes(settings.config?.github?.refreshMinutes));

  function setRefreshMinutes(value: number) {
    const minutes = clampRefreshMinutes(value);
    void updateSettings(
      (config) => (config.github = { ...config.github, refreshMinutes: minutes }),
    );
  }
</script>

<AccountSection load={getGithubAccount} disconnect={disconnectGithub} bind:error>
  {#snippet summary(account: GithubAccount)}
    <img src={account.avatarUrl} alt="" width="40" height="40" />
    <div class="who">
      <strong>{account.name ?? account.login}</strong>
      <span class="hint">Connecté en tant que @{account.login}</span>
    </div>
  {/snippet}

  {#snippet details(account: GithubAccount)}
    {@const missing = missingScopes(account)}
    {#if missing.length > 0}
      <p class="warning" role="status">
        Ce jeton n'a pas les droits {missing.map((s) => `« ${s} »`).join(" et ")} : une partie de l'activité
        ne pourra pas s'afficher.
      </p>
    {/if}
  {/snippet}

  {#snippet form(connected: (account: GithubAccount) => void)}
    <form onsubmit={(event) => connect(event, connected)}>
      <p class="hint">
        Créez un jeton personnel sur GitHub avec les droits « repo » et « notifications », puis
        collez-le ici. Il est gardé dans le coffre du système (Gestionnaire d'identification sous
        Windows, trousseau sous Linux), jamais dans un fichier.
      </p>
      <button type="button" class="link" onclick={() => open(NEW_TOKEN_URL)}>
        <ExternalLink size={14} /> Créer un jeton sur GitHub
      </button>
      <label>
        <span>Jeton personnel</span>
        <input
          type="password"
          autocomplete="off"
          spellcheck="false"
          placeholder="ghp_… ou github_pat_…"
          bind:value={token}
        />
      </label>
      <div class="actions">
        <button type="submit" class="primary" disabled={busy || !token.trim()}>
          {busy ? "Vérification…" : "Se connecter"}
        </button>
      </div>
    </form>
  {/snippet}
</AccountSection>

<h3 class="spaced">Activité</h3>
<RefreshMinutesField minutes={refreshMinutes} onchange={setRefreshMinutes} />
<p class="hint">
  Chaque actualisation fait quatre requêtes, bien en dessous des limites de l'API GitHub.
</p>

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

  img {
    border-radius: 50%;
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
  }

  form .actions {
    justify-content: flex-end;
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

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .primary {
    border-color: var(--color-accent);
    background: var(--color-accent);
    color: var(--color-on-accent);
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

  .warning {
    margin: 0.25rem 0 0;
    color: var(--color-warning);
    font-size: 0.875rem;
  }
</style>
