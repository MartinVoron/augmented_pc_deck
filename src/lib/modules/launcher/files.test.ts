import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { onFileDrop, pickPath } from "./files";

vi.mock("@tauri-apps/plugin-dialog", () => ({ open: vi.fn() }));
vi.mock("@tauri-apps/api/webview", () => ({ getCurrentWebview: vi.fn() }));

type DragHandler = (event: {
  payload: { type: string; paths: string[]; position: { x: number; y: number } };
}) => void;

/** Webview factice : garde le gestionnaire de glisser-déposer pour le déclencher. */
function fakeWebview() {
  let handler: DragHandler | undefined;
  const unlisten = vi.fn();
  vi.mocked(getCurrentWebview).mockReturnValue({
    onDragDropEvent: vi.fn(async (fn: DragHandler) => {
      handler = fn;
      return unlisten;
    }),
  } as never);
  return {
    unlisten,
    fire: (payload: Parameters<DragHandler>[0]["payload"]) => handler?.({ payload }),
  };
}

describe("choix de fichiers du lanceur", () => {
  beforeEach(() => {
    vi.mocked(open).mockReset();
  });

  it("ouvre le sélecteur de dossier", async () => {
    vi.mocked(open).mockResolvedValue("C:\\Projets");
    expect(await pickPath("folder")).toBe("C:\\Projets");
    expect(open).toHaveBeenCalledWith(
      expect.objectContaining({ directory: true, title: "Choisir un dossier" }),
    );
  });

  it("filtre les images pour une icône", async () => {
    vi.mocked(open).mockResolvedValue("C:\\icone.svg");
    await pickPath("image");
    const options = vi.mocked(open).mock.calls[0][0] as { filters: { extensions: string[] }[] };
    expect(options.filters[0].extensions).toContain("svg");
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ title: "Choisir une icône" }));
  });

  it("renvoie null quand le sélecteur est annulé", async () => {
    vi.mocked(open).mockResolvedValue(null);
    expect(await pickPath("file")).toBeNull();
  });
});

describe("glisser-déposer de fichiers", () => {
  it("transmet les fichiers déposés avec l'élément sous le curseur, en pixels CSS", async () => {
    const webview = fakeWebview();
    const ondrop = vi.fn();
    const stop = onFileDrop(ondrop);
    await vi.waitFor(() => expect(getCurrentWebview).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));

    const target = document.createElement("div");
    document.elementFromPoint = vi.fn(() => target);
    Object.defineProperty(window, "devicePixelRatio", { configurable: true, value: 2 });
    webview.fire({ type: "drop", paths: ["C:\\a.exe"], position: { x: 200, y: 100 } });
    expect(document.elementFromPoint).toHaveBeenCalledWith(100, 50);
    expect(ondrop).toHaveBeenCalledWith(["C:\\a.exe"], target);

    webview.fire({ type: "enter", paths: ["C:\\a.exe"], position: { x: 0, y: 0 } });
    webview.fire({ type: "drop", paths: [], position: { x: 0, y: 0 } });
    expect(ondrop).toHaveBeenCalledTimes(1);

    stop();
    expect(webview.unlisten).toHaveBeenCalled();
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("arrête l'écoute même si elle n'a pas encore démarré", async () => {
    const webview = fakeWebview();
    const stop = onFileDrop(() => {});
    stop();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(webview.unlisten).toHaveBeenCalled();
  });

  it("ne fait rien hors de Tauri", async () => {
    vi.mocked(getCurrentWebview).mockImplementation(() => {
      throw new Error("hors Tauri");
    });
    const stop = onFileDrop(() => {});
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(() => stop()).not.toThrow();
  });
});
