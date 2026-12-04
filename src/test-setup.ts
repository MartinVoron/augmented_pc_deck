// Préparation commune des tests de l'interface (voir vitest.config.ts).

// jsdom ne connaît pas `matchMedia`, dont se sert `svelte/motion` (mouvements réduits).
if (typeof window.matchMedia !== "function") {
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

// jsdom ne connaît pas non plus `element.animate`, dont se servent les transitions de
// Svelte : une animation factice qui se termine tout de suite.
if (typeof Element.prototype.animate !== "function") {
  Element.prototype.animate = function animate() {
    const animation = {
      currentTime: 0,
      playState: "finished",
      effect: null,
      onfinish: null as null | (() => void),
      oncancel: null,
      finished: Promise.resolve(),
      cancel() {},
      finish() {},
      play() {},
      pause() {},
      reverse() {},
      addEventListener() {},
      removeEventListener() {},
    };
    setTimeout(() => animation.onfinish?.(), 0);
    return animation as unknown as Animation;
  };
}

// jsdom n'a pas ResizeObserver : bind:clientWidth en a besoin. Un observateur vide suffit.
if (!("ResizeObserver" in globalThis)) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
