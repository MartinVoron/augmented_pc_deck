<!--
  Options d'une tuile des scripts en mode édition : modifier la liste.
-->
<script lang="ts">
  import { Pencil } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import ScriptsDialog from "./ScriptsDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <Pencil size={14} /> Scripts…
</button>

{#if open}
  <ScriptsDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
