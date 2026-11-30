<!--
  Options d'une tuile Horloge en mode édition : afficher les secondes.
-->
<script lang="ts">
  import type { TileConfig } from "../../grid/defaultLayout";
  import { updateTile } from "../../grid/state";

  let { tile }: { tile: TileConfig } = $props();
</script>

<label class="option">
  <input
    type="checkbox"
    checked={tile.showSeconds ?? false}
    onchange={(event) => {
      const checked = event.currentTarget.checked;
      void updateTile(tile.id, (t) => (t.showSeconds = checked));
    }}
  />
  Afficher les secondes
</label>
