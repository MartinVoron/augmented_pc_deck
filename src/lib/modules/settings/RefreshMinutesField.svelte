<!-- Champ « Actualiser toutes les … minutes » des tuiles qui interrogent un service. -->
<script lang="ts">
  import { MAX_REFRESH_MINUTES, MIN_REFRESH_MINUTES } from "../../refresh";

  let { minutes, onchange }: { minutes: number; onchange: (minutes: number) => void } = $props();
</script>

<label>
  <span>Actualiser toutes les</span>
  <input
    type="number"
    min={MIN_REFRESH_MINUTES}
    max={MAX_REFRESH_MINUTES}
    value={minutes}
    onchange={(event) => onchange(event.currentTarget.valueAsNumber)}
  />
  <span>minutes</span>
</label>

<style>
  label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.4rem 0;
    color: var(--color-text);
    font-size: 0.875rem;
  }

  input {
    width: 4.5rem;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--color-border);
    border-radius: 0.5rem;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
  }
</style>
