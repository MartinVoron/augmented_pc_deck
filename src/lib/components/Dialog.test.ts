import { fireEvent, render, screen } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { describe, expect, it, vi } from "vitest";
import Dialog from "./Dialog.svelte";

function content(html: string) {
  return createRawSnippet(() => ({ render: () => html }));
}

function renderDialog(
  props: Record<string, unknown> = {},
  html = "<div><button>Un</button><button>Deux</button></div>",
) {
  return render(Dialog, {
    props: { title: "Réglages", onclose: () => {}, children: content(html), ...props },
  });
}

/** Laisse passer le focus initial que la fenêtre prend après son montage. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Dialog", () => {
  it("affiche le titre et le contenu, et ferme avec le bouton Fermer", async () => {
    const onclose = vi.fn();
    renderDialog({ onclose });
    expect(screen.getByRole("dialog", { name: "Réglages" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Un" })).toBeTruthy();
    await fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("ferme avec Échap, ou appelle onescape s'il est fourni", async () => {
    const onclose = vi.fn();
    const onescape = vi.fn();
    const { unmount } = renderDialog({ onclose });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onclose).toHaveBeenCalledTimes(1);
    unmount();

    renderDialog({ onclose, onescape });
    await fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onescape).toHaveBeenCalledTimes(1);
    expect(onclose).toHaveBeenCalledTimes(1);
  });

  it("garde le focus dans la fenêtre avec Tab et Maj+Tab", async () => {
    renderDialog();
    await settle();
    // Ordre de tabulation : « Fermer » (en-tête) puis les boutons du contenu.
    const close = screen.getByRole("button", { name: "Fermer" });
    const last = screen.getByRole("button", { name: "Deux" });

    last.focus();
    await fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(close);

    await fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("ramène le focus dans la fenêtre si Tab part de l'extérieur", async () => {
    renderDialog();
    await settle();
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.focus();

    await fireEvent.keyDown(outside, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Fermer" }));

    outside.focus();
    await fireEvent.keyDown(outside, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Deux" }));
    outside.remove();
  });

  it("donne le focus au champ marqué autofocus", async () => {
    renderDialog({}, '<input aria-label="Nom" autofocus>');
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Nom" })),
    );
  });

  it("garde le focus sur la fenêtre quand elle n'a rien de focalisable", async () => {
    renderDialog({}, "<p>Rien à cliquer</p>");
    await settle();
    const close = screen.getByRole("button", { name: "Fermer" });
    close.focus();
    await fireEvent.keyDown(close, { key: "Tab" });
    expect(document.activeElement).toBe(close);
  });

  it("se place en panneau collé au bord droit", () => {
    renderDialog({ placement: "right" });
    expect(document.querySelector(".backdrop")?.getAttribute("data-placement")).toBe("right");
    expect(screen.getByRole("dialog").style.getPropertyValue("--dialog-width")).toBe("26rem");
  });

  it("affiche le contenu d'en-tête fourni", () => {
    render(Dialog, {
      props: {
        title: "Recherche",
        onclose: () => {},
        headerExtra: createRawSnippet(() => ({ render: () => '<input aria-label="Chercher">' })),
        children: content("<p>x</p>"),
      },
    });
    expect(screen.getByRole("textbox", { name: "Chercher" })).toBeTruthy();
  });
});
