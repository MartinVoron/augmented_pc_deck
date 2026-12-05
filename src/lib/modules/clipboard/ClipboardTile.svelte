<!--
  Tuile « Presse-papiers » : les derniers textes copiés, du plus récent au plus ancien.
  Un clic recopie l'entrée. L'historique vit dans le Rust, rafraîchi toutes les 2 secondes.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { call } from "../../tauri";
  import { poll } from "../../polling";
  import { timeAgo } from "../../timeAgo";
  import { fitItems } from "../../actions/fitItems";
  import HiddenCount from "../../components/HiddenCount.svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { previewOf, type ClipEntry } from ".";

  // Comme toutes les tuiles, elle reçoit sa configuration, mais n'en a pas besoin.
  // eslint-disable-next-line no-empty-pattern
  let {}: { tile?: TileConfig } = $props();

  const REFRESH_MS = 2000;

  let entries = $state<ClipEntry[]>([]);
  let copied = $state<number | null>(null);
  let hidden = $state(0);
  let error = $state("");

  onMount(() =>
    poll(async () => {
      try {
        entries = await call("clipboard_history");
        error = "";
      } catch (e) {
        error = (e as Error).message;
      }
    }, REFRESH_MS),
  );

  async function copy(entry: ClipEntry) {
    try {
      await call("clipboard_copy", { text: entry.text });
      copied = entry.copiedAt;
      error = "";
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="clipboard">
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
  {#if entries.length === 0}
    <p class="empty">Rien n'a encore été copié.</p>
  {:else}
    <ul use:fitItems={(n) => (hidden = n)}>
      {#each entries as entry (entry.copiedAt + entry.text)}
        <li>
          <button
            class="entry"
            type="button"
            title={entry.text}
            aria-label="Recopier : {previewOf(entry.text)}"
            onclick={() => copy(entry)}
          >
            <span class="text">{previewOf(entry.text)}</span>
            <span class="time">
              {copied === entry.copiedAt ? "copié" : timeAgo(entry.copiedAt)}
            </span>
          </button>
        </li>
      {/each}
    </ul>
    <HiddenCount count={hidden} />
  {/if}
</div>

<style>
  .clipboard {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    height: 100%;
    min-height: 0;
  }

  ul {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 0.2rem;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: hidden;
    list-style: none;
  }

  li {
    flex: none;
  }

  .entry {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.5rem;
    border: none;
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: inherit;
    font: inherit;
    font-size: 0.78rem;
    text-align: left;
    cursor: pointer;
  }

  .entry:hover,
  .entry:focus-visible {
    background: var(--color-surface-hover);
  }

  .text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .time {
    flex: none;
    color: var(--color-text-muted);
    font-size: 0.68rem;
  }

  .empty,
  .error {
    margin: 0;
    font-size: 0.78rem;
    color: var(--color-text-muted);
  }

  .error {
    color: var(--color-danger-text);
  }
</style>
