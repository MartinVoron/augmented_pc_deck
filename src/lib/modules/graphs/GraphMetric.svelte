<!--
  Une mesure en temps réel : nom, valeur et courbe des dernières secondes (0 à 100 %).
  Orange au-delà de 85 % et rouge au-delà de 95 %, comme la tuile Processeur et mémoire.
-->
<script lang="ts">
  /** Nombre de mesures gardées (une par seconde, soit une minute). */
  const CAPACITY = 60;

  let {
    label,
    value,
    history,
    valueText,
    title,
  }: {
    label: string;
    /** Valeur actuelle en pourcentage, ou `null` si elle est indisponible. */
    value: number | null;
    history: number[];
    /** Texte affiché à la place du pourcentage (ex. « Indisponible »). */
    valueText?: string;
    title?: string;
  } = $props();

  let level = $derived(
    value === null ? "none" : value >= 95 ? "danger" : value >= 85 ? "warning" : "normal",
  );
  let shown = $derived(valueText ?? (value === null ? "—" : `${Math.round(value)} %`));

  /** Points de la courbe, alignés à droite : la plus récente à droite. */
  let points = $derived(
    history.map((v, i) => {
      const x = ((CAPACITY - history.length + i) / (CAPACITY - 1)) * 100;
      const y = 100 - Math.min(100, Math.max(0, v));
      return { x, y };
    }),
  );
  let line = $derived(points.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "));
  let area = $derived(
    points.length < 2
      ? ""
      : `M${points[0].x.toFixed(2)},100 L${points
          .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
          .join(" L")} L${points[points.length - 1].x.toFixed(2)},100 Z`,
  );
</script>

<div class="metric" data-level={level} {title}>
  <div class="head">
    <span class="label">{label}</span>
    <span class="value">{shown}</span>
  </div>
  <svg class="chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path class="area" d={area} />
    <polyline class="line" points={line} />
  </svg>
</div>

<style>
  .metric {
    --glow-color: var(--color-accent);
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    padding: 0.3rem 0.45rem 0.2rem;
    border-radius: 0.5rem;
    background: var(--color-surface);
  }

  .metric[data-level="warning"] {
    --glow-color: var(--color-warning);
  }

  .metric[data-level="danger"] {
    --glow-color: var(--color-danger);
  }

  .head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.3rem;
    min-width: 0;
    font-size: 0.7rem;
    line-height: 1.2;
  }

  /* Case étroite (une seule colonne de tuile) : le nom passe au-dessus de la valeur. */
  @container (max-width: 7.5rem) {
    .head {
      flex-direction: column;
      gap: 0;
    }
  }

  .label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--color-text-muted);
  }

  .value {
    flex: none;
    white-space: nowrap;
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .chart {
    flex: 1 1 0;
    min-height: 0;
    width: 100%;
    margin-top: 0.15rem;
  }

  .area {
    fill: var(--glow-color);
    opacity: 0.18;
  }

  .line {
    fill: none;
    stroke: var(--glow-color);
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
  }
</style>
