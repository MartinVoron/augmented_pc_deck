import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addTodo, editTodo, moveTodo, type Todo } from ".";
import type { TileConfig } from "../../grid/defaultLayout";
import { loadSettings } from "../settings/state.svelte";
import type { FakeBackend } from "../../testing/fakeBackend";
import { onePage, useFakeBackend } from "../../testing/vitest";
import TodosTile from "./TodosTile.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

const todos: Todo[] = [
  { id: "tache-1", text: "Appeler le garage", done: true },
  { id: "tache-2", text: "Courses", done: false },
  { id: "tache-3", text: "Payer la facture", done: false },
];
const tile: TileConfig = { id: "todos-1", kind: "todos", title: "Tâches", size: "8x8", todos };

let backend: FakeBackend;

function savedTile() {
  return backend.config.layout.pages[0].tiles[0];
}

describe("TodosTile", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("ajoute une tâche", async () => {
    render(TodosTile, { tile });
    await fireEvent.input(screen.getByRole("textbox", { name: "Nouvelle tâche" }), {
      target: { value: "  Arroser les plantes " },
    });
    await fireEvent.submit(screen.getByRole("textbox", { name: "Nouvelle tâche" }));

    expect(savedTile()?.todos?.at(-1)).toEqual({
      id: "tache-4",
      text: "Arroser les plantes",
      done: false,
    });
  });

  it("coche, supprime et réordonne", async () => {
    render(TodosTile, { tile });
    expect(screen.getByText("2 à faire, 1 terminée")).toBeTruthy();

    await fireEvent.click(screen.getByRole("checkbox", { name: "Terminée : Courses" }));
    expect(savedTile()?.todos?.[1].done).toBe(true);

    await fireEvent.click(screen.getByRole("button", { name: "Monter Payer la facture" }));
    expect(savedTile()?.todos?.map((t) => t.id)).toEqual(["tache-1", "tache-3", "tache-2"]);

    await fireEvent.click(screen.getByRole("button", { name: "Supprimer Appeler le garage" }));
    expect(savedTile()?.todos?.map((t) => t.id)).toEqual(["tache-3", "tache-2"]);
  });

  it("modifie le texte d'une tâche", async () => {
    render(TodosTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Courses" }));
    const input = screen.getByRole("textbox", { name: "Texte de la tâche" });
    await fireEvent.input(input, { target: { value: "Courses du samedi" } });
    await fireEvent.keyDown(input, { key: "Enter" });

    expect(savedTile()?.todos?.[1].text).toBe("Courses du samedi");
  });

  it("masque les tâches terminées", async () => {
    render(TodosTile, { tile: { ...tile, hideDone: true } });
    expect(screen.queryByText("Appeler le garage")).toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Masquer les tâches terminées" }));
    expect(savedTile()?.hideDone).toBe(false);
  });

  it("modifie la liste sans perdre les tâches masquées", () => {
    expect(addTodo(todos, "   ")).toBe(todos);
    expect(editTodo(todos, "tache-2", " ").map((t) => t.id)).toEqual(["tache-1", "tache-3"]);
    const visible = todos.filter((t) => !t.done);
    expect(moveTodo(todos, "tache-2", -1, visible)).toBe(todos);
    expect(moveTodo(todos, "tache-3", -1, visible).map((t) => t.id)).toEqual([
      "tache-1",
      "tache-3",
      "tache-2",
    ]);
  });
});

describe("TodosTile : cas limites", () => {
  beforeEach(async () => {
    backend = useFakeBackend({}, onePage([tile]));
    await loadSettings();
  });

  it("indique une liste vide, puis une liste entièrement faite", () => {
    const { unmount } = render(TodosTile, { tile: { ...tile, todos: [] } });
    expect(screen.getByText("Rien à faire pour l'instant.")).toBeTruthy();
    unmount();

    render(TodosTile, {
      tile: { ...tile, todos: [{ id: "x", text: "Fait", done: true }], hideDone: true },
    });
    expect(screen.getByText("Tout est fait !")).toBeTruthy();
  });

  it("accorde le compte au singulier", () => {
    render(TodosTile, { tile: { ...tile, todos: [{ id: "a", text: "Seule", done: true }] } });
    expect(screen.getByText(/0 à faire, 1 terminée/)).toBeTruthy();
  });

  it("annule la modification avec Échap, et un texte vide supprime la tâche", async () => {
    render(TodosTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Modifier Courses" }));
    const input = screen.getByRole("textbox", { name: "Texte de la tâche" });
    await fireEvent.input(input, { target: { value: "Autre" } });
    await fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Texte de la tâche" })).toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Modifier Courses" }));
    const again = screen.getByRole("textbox", { name: "Texte de la tâche" });
    await fireEvent.input(again, { target: { value: "   " } });
    await fireEvent.keyDown(again, { key: "Enter" });
    await vi.waitFor(() =>
      expect(savedTile()?.todos?.map((t) => t.text)).toEqual([
        "Appeler le garage",
        "Payer la facture",
      ]),
    );
  });

  it("descend une tâche d'un cran", async () => {
    render(TodosTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Descendre Courses" }));
    expect(savedTile()?.todos?.map((t) => t.id)).toEqual(["tache-1", "tache-3", "tache-2"]);
  });

  it("monte une tâche d'un cran", async () => {
    render(TodosTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Monter Courses" }));
    expect(savedTile()?.todos?.map((t) => t.id)).toEqual(["tache-2", "tache-1", "tache-3"]);
  });

  it("masque les tâches terminées", async () => {
    render(TodosTile, { tile });
    await fireEvent.click(screen.getByRole("button", { name: "Masquer les tâches terminées" }));
    await vi.waitFor(() => expect(savedTile()?.hideDone).toBe(true));
  });
});
