<!--
  Réglages d'une tuile API : adresse https, chemin vers la donnée et libellé facultatif.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import Dialog from "../../components/Dialog.svelte";
  import { findTile, updateTile } from "../../grid/state";
  import { settings } from "../settings/state.svelte";
  import { isValidPath } from ".";

  let { tileId, onclose }: { tileId: string; onclose: () => void } = $props();

  let tile = $derived(findTile(settings.config, tileId));
  // Valeurs de départ seulement : la saisie ne doit pas être écrasée par la config.
  let url = $state(untrack(() => tile?.apiUrl ?? ""));
  let path = $state(untrack(() => tile?.apiPath ?? ""));
  let label = $state(untrack(() => tile?.apiLabel ?? ""));
  let error = $state("");

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (!url.trim().startsWith("https://")) {
      error = "L'adresse doit commencer par https://";
      return;
    }
    if (!isValidPath(path)) {
      error = "Le chemin contient un morceau vide (ex. « a..b »).";
      return;
    }
    await updateTile(tileId, (t) => {
      t.apiUrl = url.trim();
      t.apiPath = path.trim();
      t.apiLabel = label.trim();
    });
    onclose();
  }
</script>

<Dialog title="API personnalisée" {onclose}>
  <form onsubmit={save}>
    <p class="hint">
      Adresse <code>https://</code> qui renvoie du JSON. Le chemin pointe la donnée à afficher, par
      exemple <code>main.temp</code> ou <code>items.0.name</code> (vide pour la réponse entière).
    </p>
    <label>
      Adresse
      <input type="text" placeholder="https://exemple.fr/api/donnee" bind:value={url} />
    </label>
    <label>
      Chemin
      <input type="text" placeholder="main.temp" bind:value={path} />
    </label>
    <label>
      Libellé (facultatif)
      <input type="text" placeholder="Température" bind:value={label} />
    </label>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="actions">
      <button type="submit" class="key primary">Enregistrer</button>
    </div>
  </form>
</Dialog>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.85rem;
  }

  input {
    font: inherit;
    font-size: 0.85rem;
  }

  .hint {
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  .error {
    color: var(--color-danger);
    font-size: 0.8rem;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
</style>
