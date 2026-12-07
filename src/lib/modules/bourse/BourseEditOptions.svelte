<!--
  Options d'une tuile Cours en mode édition : choisir les symboles suivis.
-->
<script lang="ts">
  import { TrendingUp } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import SymbolsDialog from "./SymbolsDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <TrendingUp size={14} /> Symboles…
</button>

{#if open}
  <SymbolsDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
