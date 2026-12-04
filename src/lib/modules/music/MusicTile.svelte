<!--
  Tuile « Musique » : titre, artiste, pochette et progression du morceau en cours,
  quelle que soit l'application qui joue, avec lecture/pause, précédent et suivant
  (grisés quand l'application ne les propose pas). Interroge Windows toutes les secondes
  (en pause quand la fenêtre est masquée) ; la barre avance entre deux mesures.
-->
<script lang="ts">
  import { Music, Pause, Play, SkipBack, SkipForward } from "@lucide/svelte";
  import { onMount } from "svelte";
  import {
    controlMusic,
    currentPosition,
    formatTime,
    getNowPlaying,
    type MusicAction,
    type NowPlaying,
  } from ".";
  import type { TileConfig } from "../../grid/defaultLayout";
  import { tileLook } from "../../grid/types";
  import { poll } from "../../polling";

  let { tile }: { tile: TileConfig } = $props();
  /** Affichage de la taille proposée la plus proche (une taille personnalisée en a une). */
  let look = $derived(tileLook(tile.size));

  let track = $state<NowPlaying | null>(null);
  let loaded = $state(false);
  let error = $state("");
  let now = $state(Date.now());

  async function refresh() {
    try {
      track = await getNowPlaying();
      error = "";
    } catch (e) {
      error = (e as Error).message;
    } finally {
      loaded = true;
      now = Date.now();
    }
  }

  onMount(() => poll(refresh, 1000));

  let controlError = $state("");

  async function control(action: MusicAction) {
    try {
      await controlMusic(action);
      controlError = "";
      // L'application met un court instant à changer d'état.
      setTimeout(() => void refresh(), 300);
    } catch (e) {
      controlError = (e as Error).message;
    }
  }

  // Fait avancer la barre en douceur pendant la lecture.
  $effect(() => {
    if (track?.status !== "playing") return;
    const interval = setInterval(() => (now = Date.now()), 250);
    return () => clearInterval(interval);
  });

  let position = $derived(track ? currentPosition(track, now) : null);
  let progress = $derived(
    track?.durationMs && position !== null ? (position / track.durationMs) * 100 : 0,
  );
</script>

{#if track}
  <div class="music" data-size={look} data-status={track.status}>
    <div class="cover">
      {#if track.thumbnail}
        <img src={track.thumbnail} alt="Pochette de {track.album || track.title}" />
      {:else}
        <Music size={28} />
      {/if}
    </div>
    <div class="info">
      <p class="title" title={track.title}>{track.title}</p>
      <p class="artist" title={track.artist}>{track.artist || "Artiste inconnu"}</p>
      <p class="source">
        {track.source}{#if track.status !== "playing"}
          · {track.status === "paused" ? "en pause" : "arrêté"}{/if}
      </p>
    </div>
    {#if track.durationMs !== null && position !== null}
      <div class="progress">
        <span
          class="groove"
          role="progressbar"
          aria-label="Progression du morceau"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-valuetext="{formatTime(position)} sur {formatTime(track.durationMs)}"
        >
          <span class="glow" style:transform="scaleX({Math.min(100, Math.max(0, progress)) / 100})"
          ></span>
        </span>
        <span class="times">
          <span>{formatTime(position)}</span>
          <span>{formatTime(track.durationMs)}</span>
        </span>
      </div>
    {/if}
    <div class="controls">
      <button
        type="button"
        class="key icon small control"
        aria-label="Morceau précédent"
        disabled={!track.canPrevious}
        onclick={() => control("previous")}
      >
        <SkipBack size={14} />
      </button>
      <button
        type="button"
        class="key icon small control play"
        aria-label={track.status === "playing" ? "Mettre en pause" : "Lecture"}
        disabled={!track.canPlayPause}
        onclick={() => control("playPause")}
      >
        {#if track.status === "playing"}<Pause size={15} />{:else}<Play size={15} />{/if}
      </button>
      <button
        type="button"
        class="key icon small control"
        aria-label="Morceau suivant"
        disabled={!track.canNext}
        onclick={() => control("next")}
      >
        <SkipForward size={14} />
      </button>
    </div>
    {#if controlError}
      <p class="control-error" role="alert">{controlError}</p>
    {/if}
  </div>
{:else if error}
  <p class="error" role="alert">{error}</p>
{:else if loaded}
  <div class="empty">
    <Music size={24} />
    <p>Rien ne joue en ce moment.</p>
  </div>
{/if}

<style>
  .music {
    display: grid;
    grid-template-areas:
      "cover info"
      "progress progress"
      "controls controls"
      "message message";
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 0.35rem 0.6rem;
  }

  .music[data-size="2x2"] {
    height: 100%;
    align-content: center;
    grid-template-areas:
      "cover"
      "info"
      "progress"
      "controls"
      "message";
    grid-template-columns: minmax(0, 1fr);
    gap: 0.25rem;
    justify-items: center;
    text-align: center;
  }

  .cover {
    grid-area: cover;
    display: grid;
    place-items: center;
    width: 3.25rem;
    aspect-ratio: 1;
    overflow: hidden;
    border-radius: 0.5rem;
    background: var(--color-bg);
    color: var(--tile-color);
  }

  .music[data-size="2x2"] .cover {
    width: min(100%, max(5.5rem, calc(100cqb - 9.5rem)));
    box-shadow: 0 6px 20px rgb(0 0 0 / 35%);
  }

  .music[data-size="1x1"] .cover {
    display: none;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .info {
    grid-area: info;
    min-width: 0;
    max-width: 100%;
  }

  p {
    margin: 0;
  }

  .title,
  .artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    color: var(--color-text);
    font-weight: 600;
  }

  .artist {
    font-size: 0.8rem;
  }

  .source {
    font-size: 0.7rem;
    opacity: 0.8;
  }

  .progress {
    grid-area: progress;
    width: 100%;
  }

  .groove {
    height: 0.35rem;
  }

  /* Progression par l'échelle (pas la largeur) : rien n'est recalculé dans la page. */
  .glow {
    transform-origin: left;
    transition: transform 0.25s linear;
  }

  .times {
    display: flex;
    justify-content: space-between;
    font-size: 0.68rem;
    font-variant-numeric: tabular-nums;
  }

  .controls {
    grid-area: controls;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    width: 100%;
  }

  /* Touches basses en rectangle arrondi : elles tiennent dans toutes les tailles. */
  .control {
    width: 2.25rem;
    min-height: 1.75rem;
    height: 1.75rem;
    border-radius: var(--key-radius);
  }

  .play {
    width: 2.75rem;
    color: var(--color-accent);
  }

  .music[data-size="1x1"] .controls {
    gap: 0.3rem;
  }

  .music[data-size="1x1"] .control {
    width: 1.9rem;
  }

  .music[data-size="1x1"] .play {
    width: 2.25rem;
  }

  /* Tuile d'une seule ligne : tout tient sans rien couper, les boutons d'abord.
     En large, les boutons passent à droite du titre ; en étroit, le texte
     secondaire s'efface. */
  @container tile (max-height: 130px) {
    .music[data-size="2x1"] {
      grid-template-areas:
        "cover info controls"
        "progress progress progress"
        "message message message";
      grid-template-columns: auto minmax(0, 1fr) auto;
    }

    .music[data-size="2x1"] .controls {
      gap: 0.3rem;
      width: auto;
    }

    .music[data-size="1x1"] .source {
      display: none;
    }
  }

  @container tile (max-height: 100px) {
    .music[data-size="1x1"] .artist,
    .music[data-size="1x1"] .times {
      display: none;
    }

    .music[data-size="1x1"] {
      row-gap: 0.25rem;
    }
  }

  .control-error {
    grid-area: message;
    color: var(--color-danger-text);
    font-size: 0.72rem;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    height: 100%;
    opacity: 0.8;
    text-align: center;
  }

  .error {
    color: var(--color-danger-text);
  }
</style>
