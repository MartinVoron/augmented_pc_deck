<!--
  Options d'une tuile Flux RSS en mode édition : choisir les adresses des flux.
-->
<script lang="ts">
  import { Rss } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import FeedsDialog from "./FeedsDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <Rss size={14} /> Flux…
</button>

{#if open}
  <FeedsDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
