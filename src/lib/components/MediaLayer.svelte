<!--
  Image ou vidéo de fond d'une zone (page de l'encoche, logo de l'encoche). Le parent doit être
  positionné et isolé (`position: relative; isolation: isolate`) : le média passe derrière son
  contenu et remplit la zone.
-->
<script lang="ts">
  import type { MediaFocus } from "../appearance";
  import { loadMedia, media } from "../appearance/state.svelte";

  /** Opacité du média, de 0 à 100 (100 par défaut). Cadrage : partie visible (absent : entier). */
  let {
    name,
    opacity = 100,
    focus,
  }: { name: string; opacity?: number; focus?: MediaFocus } = $props();
  let source = $derived(media[name]);
  let video: HTMLVideoElement | undefined = $state();

  $effect(() => {
    void loadMedia(name);
  });

  // Vidéo muette en boucle ; pause quand la fenêtre est masquée ou que Windows réduit les animations.
  $effect(() => {
    const element = video;
    if (!element) return;
    const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (document.hidden || reduced?.matches) element.pause();
      else void element.play().catch(() => {});
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    reduced?.addEventListener("change", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      reduced?.removeEventListener("change", sync);
    };
  });
</script>

{#if source?.video}
  <video
    class="media"
    bind:this={video}
    src={source.video}
    muted
    loop
    autoplay
    playsinline
    preload="auto"
    aria-hidden="true"
    tabindex="-1"
    style:opacity={opacity / 100}
    style:object-position={focus && `${focus.x}% ${focus.y}%`}
    style:transform-origin={focus && `${focus.x}% ${focus.y}%`}
    style:transform={focus && focus.zoom !== 100 ? `scale(${focus.zoom / 100})` : undefined}
  ></video>
{:else if source?.url}
  <img
    class="media"
    src={source.url}
    alt=""
    style:opacity={opacity / 100}
    style:object-position={focus && `${focus.x}% ${focus.y}%`}
    style:transform-origin={focus && `${focus.x}% ${focus.y}%`}
    style:transform={focus && focus.zoom !== 100 ? `scale(${focus.zoom / 100})` : undefined}
  />
{/if}

<style>
  .media {
    position: absolute;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
</style>
