<!--
  Tuile du bloc-notes : une zone de texte libre pour noter une idée sans quitter ce qu'on fait.
  Le texte est enregistré dans la configuration de la tuile, peu après la dernière frappe
  et tout de suite quand on quitte la zone.
-->
<script lang="ts">
  import { onDestroy } from "svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateNotesTile } from "./state";

  let { tile }: { tile: TileConfig } = $props();

  const SAVE_DELAY_MS = 400;

  // Frappe en cours, pas encore enregistrée : elle prime sur le texte de la configuration.
  let draft = $state<string | null>(null);
  let text = $derived(draft ?? tile.note ?? "");
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    clearTimeout(timer);
    if (draft === null) return;
    const value = draft;
    void updateNotesTile(tile.id, value).then(() => {
      if (draft === value) draft = null;
    });
  }

  function input(value: string) {
    draft = value;
    clearTimeout(timer);
    timer = setTimeout(flush, SAVE_DELAY_MS);
  }

  onDestroy(flush);
</script>

<div class="notes">
  <textarea
    aria-label="Texte du bloc-notes"
    placeholder="Noter une idée…"
    value={text}
    oninput={(event) => input(event.currentTarget.value)}
    onblur={flush}></textarea>
</div>

<style>
  .notes {
    display: flex;
    height: 100%;
  }

  textarea {
    flex: 1;
    width: 100%;
    min-height: 0;
    padding: 0.35rem 0.4rem;
    border: 1px solid var(--color-border);
    border-radius: 0.375rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
    font-size: 0.8rem;
    line-height: 1.4;
    resize: none;
  }

  textarea::placeholder {
    color: var(--color-text-muted);
  }
</style>
