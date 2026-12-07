<!--
  Options d'une tuile API personnalisée en mode édition : adresse, chemin et libellé.
-->
<script lang="ts">
  import { Braces } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import ApiDialog from "./ApiDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <Braces size={14} /> API…
</button>

{#if open}
  <ApiDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
