<!--
  Options d'une tuile du lanceur en mode édition : modifier les raccourcis.
-->
<script lang="ts">
  import { Pencil } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import ShortcutsDialog from "./ShortcutsDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <Pencil size={14} /> Raccourcis…
</button>

{#if open}
  <ShortcutsDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
