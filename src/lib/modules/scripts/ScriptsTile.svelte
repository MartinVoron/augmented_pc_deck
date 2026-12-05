<!--
  Tuile des scripts : une touche par script. Un clic lance la commande ; si elle
  échoue, le message s'affiche dans la tuile.
-->
<script lang="ts">
  import { Plus, Terminal } from "@lucide/svelte";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import type { AppError } from "../../tauri";
  import { runScript, type Script } from ".";
  import ScriptsDialog from "./ScriptsDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  /** Éléments de la liste qui ne tiennent pas dans la tuile. */
  let hidden = $state(0);

  let scripts = $derived(tile.scripts ?? []);
  let error = $state("");
  let errorTimer: ReturnType<typeof setTimeout> | undefined;
  let showDialog = $state(false);

  async function run(script: Script) {
    clearTimeout(errorTimer);
    error = "";
    try {
      await runScript(script);
    } catch (e) {
      const { code, message } = e as AppError;
      error = code === "not_found" ? `${message}. Modifiez ou supprimez ce script.` : message;
      errorTimer = setTimeout(() => (error = ""), 8000);
    }
  }
</script>

<div class="scripts">
  {#if scripts.length === 0}
    <div class="empty">
      <p>Aucun script pour l'instant.</p>
      <button type="button" class="key small add" onclick={() => (showDialog = true)}>
        <Plus size={14} /> Ajouter un script
      </button>
    </div>
  {:else}
    <ul use:fitItems={(n) => (hidden = n)}>
      {#each scripts as script (script.id)}
        <li>
          <button
            type="button"
            class="key script"
            title={script.args ? `${script.command} ${script.args}` : script.command}
            onclick={() => run(script)}
          >
            <Terminal size={28} />
            <span class="name">{script.name}</span>
          </button>
        </li>
      {/each}
    </ul>
    <HiddenCount count={hidden} />
  {/if}

  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</div>

{#if showDialog}
  <ScriptsDialog tileId={tile.id} onclose={() => (showDialog = false)} />
{/if}

<style>
  .scripts {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
    align-content: start;
    gap: 0.4rem;
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  .script {
    flex-direction: column;
    gap: 0.2rem;
    width: 100%;
    min-height: 0;
    padding: 0.4rem 0.15rem 0.3rem;
  }

  .name {
    max-width: 100%;
    overflow: hidden;
    font-size: 0.72rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .empty {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    text-align: center;
  }

  .empty p {
    margin: 0;
    opacity: 0.8;
  }

  .error {
    margin: 0.3rem 0 0;
    color: var(--danger, #ff453a);
    font-size: 0.75rem;
  }
</style>
