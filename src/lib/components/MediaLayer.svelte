<!--
  Image ou vidéo de fond d'une zone (page de l'encoche, logo de l'encoche). Le parent doit être
  positionné et isolé (`position: relative; isolation: isolate`) : le média passe derrière son
  contenu et remplit la zone.
-->
<script lang="ts">
  import { loadMedia, media } from "../appearance/state.svelte";

  let { name }: { name: string } = $props();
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
  ></video>
{:else if source?.url}
  <img class="media" src={source.url} alt="" />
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
