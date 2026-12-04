<!--
  Tuile « Horloge » : l'heure et la date du jour. En 1×1, l'heure et une date courte ;
  en 2×1 et 2×2, l'heure en grand et la date complète. Les secondes sont en option
  (mode édition).
-->
<script lang="ts">
  import { formatDate, formatShortDate, formatTime, nextTickDelay } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));

  let now = $state(new Date());
  let seconds = $derived(tile.showSeconds ?? false);
  let compact = $derived(look === "1x1");

  // Se recale sur la seconde (ou la minute) suivante pour ne jamais être en retard.
  $effect(() => {
    const withSeconds = seconds;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(
        () => {
          now = new Date();
          schedule();
        },
        nextTickDelay(new Date(), withSeconds),
      );
    };
    now = new Date();
    schedule();
    return () => clearTimeout(timer);
  });
</script>

<div class="clock" class:seconds data-size={look}>
  <time datetime={now.toISOString()} class="time digits">{formatTime(now, seconds)}</time>
  <span class="date">{compact ? formatShortDate(now) : formatDate(now)}</span>
</div>

<style>
  .clock {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    height: 100%;
    text-align: center;
  }

  /* Affichage géant : police étroite à chiffres de largeur fixe (.digits). */
  .time {
    color: var(--color-text);
    font-size: 2.6rem;
  }

  [data-size="2x1"] .time {
    font-size: 4rem;
  }

  [data-size="2x2"] .time {
    font-size: 6rem;
  }

  /* Avec les secondes, l'heure est plus large : elle se réduit pour rester dans la tuile. */
  .clock.seconds[data-size="2x1"] .time {
    font-size: min(4rem, 13cqi);
  }

  .clock.seconds[data-size="2x2"] .time {
    font-size: min(6rem, 13cqi);
  }

  .date {
    color: var(--color-text-muted);
    font-size: 0.8rem;
  }

  [data-size="2x2"] .date {
    font-size: 1.1rem;
  }
</style>
