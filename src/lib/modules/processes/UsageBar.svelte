<!--
  Une ligne de mesure : nom, barre de remplissage et valeur.
  Rainure lumineuse d'accent, orange au-delà de 85 % et rouge au-delà de 95 %.
-->
<script lang="ts">
  let { label, value, detail }: { label: string; value: number; detail: string } = $props();

  let level = $derived(value >= 95 ? "danger" : value >= 85 ? "warning" : "normal");
</script>

<div class="row" data-level={level}>
  <span class="label">{label}</span>
  <span
    class="groove"
    role="meter"
    aria-label={label}
    aria-valuenow={Math.round(value)}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuetext={detail}
  >
    <span class="glow" style:transform="scaleX({Math.min(100, Math.max(0, value)) / 100})"></span>
  </span>
  <span class="detail">{detail}</span>
</div>

<style>
  .row {
    display: contents;
  }

  .row[data-level="warning"] {
    --glow-color: var(--color-warning);
  }

  .row[data-level="danger"] {
    --glow-color: var(--color-danger);
  }

  .label,
  .detail {
    white-space: nowrap;
  }

  .detail {
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  /* Remplissage par l'échelle (pas la largeur) : rien n'est recalculé dans la page. */
  .glow {
    transform-origin: left;
    transition: transform var(--duration-move) var(--spring-calm);
  }
</style>
