<!--
  Paramètres Google Agenda : droit de lecture de l'agenda, dans la même connexion Google que Gmail.
  Si Gmail est déjà connecté, il suffit d'autoriser l'agenda ; sinon l'identifiant OAuth est
  demandé (l'API Google Agenda doit être activée dans ce projet).
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { BookOpen, ExternalLink, RefreshCw } from "@lucide/svelte";
  import { openInBrowser } from "../../browser";
  import AccountSection from "../settings/AccountSection.svelte";
  import { getGmailAccount } from "../gmail";
  import {
    connectCalendar,
    CREDENTIALS_URL,
    disconnectCalendar,
    getCalendarAccount,
    GUIDE_URL,
    type CalendarAccount,
  } from ".";

  let clientId = $state("");
  let clientSecret = $state("");
  let waiting = $state(false);
  let error = $state("");
  /** Adresse du compte Gmail déjà connecté : la même connexion Google sert à l'agenda. */
  let gmailEmail = $state<string | null>(null);

  onMount(async () => {
    gmailEmail = (await getGmailAccount().catch(() => null))?.email ?? null;
  });

  let canConnect = $derived(clientId.trim() !== "" && clientSecret.trim() !== "" && !waiting);

  /** Sans identifiant saisi, le Rust réutilise celui qui est enregistré (reconnexion). */
  async function connect(connected: (account: CalendarAccount) => void) {
    waiting = true;
    error = "";
    try {
      connected(await connectCalendar(clientId, clientSecret));
      clientId = "";
      clientSecret = "";
    } catch (e) {
      error = (e as Error).message;
    } finally {
      waiting = false;
    }
  }

  function submit(event: SubmitEvent, connected: (account: CalendarAccount) => void) {
    event.preventDefault();
    if (canConnect) void connect(connected);
  }

  function open(url: string) {
    openInBrowser(url).catch((e: Error) => (error = e.message));
  }
</script>

{#snippet waitingHint()}
  {#if waiting}
    <p class="hint" role="status">
      Terminez la connexion dans le navigateur qui vient de s'ouvrir…
    </p>
  {/if}
{/snippet}

<AccountSection load={getCalendarAccount} disconnect={disconnectCalendar} bind:error>
  {#snippet summary(account: CalendarAccount)}
    <div class="who">
      <strong>{account.email}</strong>
      <span class="hint">Connecté en lecture seule</span>
    </div>
  {/snippet}

  {#snippet actions(connected: (account: CalendarAccount) => void)}
    <button class="key" type="button" disabled={waiting} onclick={() => connect(connected)}>
      <RefreshCw size={14} /> Se reconnecter
    </button>
  {/snippet}

  {#snippet details()}
    {@render waitingHint()}
  {/snippet}

  {#snippet form(connected: (account: CalendarAccount) => void)}
    {#if gmailEmail}
      <p class="hint">
        Gmail est connecté avec {gmailEmail}. Autorisez l'agenda avec la même connexion Google, sans
        nouvel identifiant.
      </p>
      {@render waitingHint()}
      <div class="actions">
        <button
          type="button"
          class="key primary"
          disabled={waiting}
          onclick={() => connect(connected)}
        >
          {waiting ? "En attente de Google…" : "Autoriser l'agenda"}
        </button>
      </div>
    {:else}
      <form onsubmit={(event) => submit(event, connected)}>
        <p class="hint">
          Gmail et l'agenda partagent une seule connexion Google. Il faut un identifiant OAuth
          (activez l'API Google Agenda dans le même projet). L'application ne pourra que lire vos
          rendez-vous&nbsp;: ni en créer, ni en modifier.
        </p>
        <div class="links">
          <button type="button" class="link" onclick={() => open(GUIDE_URL)}>
            <BookOpen size={14} /> Guide pas à pas
          </button>
          <button type="button" class="link" onclick={() => open(CREDENTIALS_URL)}>
            <ExternalLink size={14} /> Console Google Cloud
          </button>
        </div>
        <label>
          <span>ID client</span>
          <input
            autocomplete="off"
            spellcheck="false"
            placeholder="…apps.googleusercontent.com"
            bind:value={clientId}
          />
        </label>
        <label>
          <span>Code secret du client</span>
          <input
            type="password"
            autocomplete="off"
            spellcheck="false"
            placeholder="GOCSPX-…"
            bind:value={clientSecret}
          />
        </label>
        {@render waitingHint()}
        <div class="actions">
          <button type="submit" class="key primary" disabled={!canConnect}>
            {waiting ? "En attente de Google…" : "Se connecter avec Google"}
          </button>
        </div>
      </form>
    {/if}
  {/snippet}
</AccountSection>

<style>
  .who {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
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

  .links,
  .actions {
    display: flex;
    gap: 1rem;
  }

  .actions {
    gap: 0.5rem;
  }

  form .actions {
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
