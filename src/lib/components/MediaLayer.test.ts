import { render } from "@testing-library/svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { media } from "../appearance/state.svelte";
import MediaLayer from "./MediaLayer.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("MediaLayer", () => {
  beforeEach(() => {
    media["fond.png"] = { url: "data:image/png;base64,AA==" };
    media["clip.mp4"] = { video: "asset:///fonds/clip.mp4" };
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
  });

  afterEach(() => {
    delete media["fond.png"];
    delete media["clip.mp4"];
    vi.unstubAllGlobals();
  });

  it("affiche une image avec son opacité", () => {
    const { container } = render(MediaLayer, { props: { name: "fond.png", opacity: 40 } });
    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("data:image/png;base64,AA==");
    expect(img.style.opacity).toBe("0.4");
  });

  it("lit une vidéo muette en boucle", () => {
    const { container } = render(MediaLayer, { props: { name: "clip.mp4" } });
    const video = container.querySelector("video") as HTMLVideoElement;
    expect(video.getAttribute("src")).toBe("asset:///fonds/clip.mp4");
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it("n'affiche rien tant que le média n'est pas lu", () => {
    const { container } = render(MediaLayer, { props: { name: "absent.png" } });
    expect(container.querySelector("img, video")).toBeNull();
  });

  it("met la vidéo en pause quand Windows demande de réduire les animations", () => {
    let listener: (() => void) | undefined;
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: (_: string, fn: () => void) => (listener = fn),
      removeEventListener: vi.fn(),
    }));
    render(MediaLayer, { props: { name: "clip.mp4" } });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    expect(listener).toBeDefined();
  });

  it("met la vidéo en pause quand la fenêtre est masquée", () => {
    render(MediaLayer, { props: { name: "clip.mp4" } });
    vi.mocked(HTMLMediaElement.prototype.pause).mockClear();
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });
});
