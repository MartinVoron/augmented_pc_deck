<!-- Vidéo de fond de l'application : muette, en boucle, sous le contenu (voir appearance/state). -->
<script lang="ts">
  import { sanitizeAppearance } from "../appearance";
  import { backdrop } from "../appearance/state.svelte";
  import { settings } from "../modules/settings/state.svelte";

  let opacity = $derived(
    sanitizeAppearance(settings.config?.appearance).custom?.backgroundOpacity ?? 100,
  );
  let video: HTMLVideoElement | undefined = $state();

  // Pause quand la fenêtre est masquée. Le réglage Windows « réduire les animations » ne coupe
  // pas la vidéo choisie : l'utilisateur l'a demandée, elle reste donc animée.
  $effect(() => {
    const element = video;
    if (!element) return;
    const sync = () => {
      if (document.hidden) element.pause();
      else void element.play().catch(() => {});
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  });
</script>

{#if backdrop.video}
  <video
    class="backdrop"
    bind:this={video}
    src={backdrop.video}
    muted
    loop
    autoplay
    playsinline
    preload="auto"
    aria-hidden="true"
    tabindex="-1"
    style:opacity={opacity / 100}
  ></video>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
  }
</style>
