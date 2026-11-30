<!--
  Contenu d'une tuile hors du mode édition : le composant que son module déclare
  dans le registre des tuiles.
-->
<script lang="ts">
  import type { TileConfig } from "../grid/defaultLayout";
  import { TILES } from "../grid/registry";

  let { tile }: { tile: TileConfig } = $props();
  let Content = $derived(TILES[tile.kind]?.Tile);
</script>

{#if Content}
  <Content {tile} />
{:else}
  <p class="soon">Bientôt disponible</p>
{/if}

<style>
  .soon {
    margin: 0;
  }
</style>
