<!--
  Options d'une tuile Météo en mode édition : choisir la ville.
-->
<script lang="ts">
  import { MapPin } from "@lucide/svelte";
  import type { TileConfig } from "../../grid/defaultLayout";
  import CityDialog from "./CityDialog.svelte";

  let { tile }: { tile: TileConfig } = $props();
  let open = $state(false);
</script>

<button type="button" class="key small option-button" onclick={() => (open = true)}>
  <MapPin size={14} /> Ville…
</button>

{#if open}
  <CityDialog tileId={tile.id} onclose={() => (open = false)} />
{/if}
