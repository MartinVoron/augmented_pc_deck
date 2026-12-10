import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import ProfilesSection from "./ProfilesSection.svelte";
import { loadSettings } from "./state.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

async function setup() {
  backend = useFakeBackend();
  await loadSettings();
  render(ProfilesSection);
}

describe("ProfilesSection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("affiche le profil actif et ne propose pas de le supprimer seul", async () => {
    await setup();
    expect(screen.getByText("Actif")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Supprimer" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it("crée un profil avec le nom saisi, puis vide le champ", async () => {
    await setup();
    const field = screen.getByRole("textbox", { name: "Nom du nouveau profil" });
    await fireEvent.input(field, { target: { value: "  Travail " } });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);

    await vi.waitFor(() =>
      expect(screen.getAllByRole("textbox", { name: "Nom du profil" }).length).toBe(2),
    );
    expect((field as HTMLInputElement).value).toBe("");
    expect(screen.getByDisplayValue("Travail")).toBeTruthy();
  });

  it("active un autre profil puis le supprime", async () => {
    await setup();
    const field = screen.getByRole("textbox", { name: "Nom du nouveau profil" });
    await fireEvent.input(field, { target: { value: "Jeux" } });
    await fireEvent.submit(field.closest("form") as HTMLFormElement);
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Activer" })).toBeTruthy());

    await fireEvent.click(screen.getByRole("button", { name: "Activer" }));
    await vi.waitFor(() => expect(screen.getAllByText("Actif").length).toBe(1));
    expect(screen.getByDisplayValue("Jeux")).toBeTruthy();

    const remove = screen.getAllByRole("button", { name: "Supprimer" });
    await fireEvent.click(remove[1]);
    await vi.waitFor(() => expect(screen.queryByDisplayValue("Jeux")).toBeNull());
  });

  it("renomme un profil à la validation du champ", async () => {
    await setup();
    const name = screen.getByRole("textbox", { name: "Nom du profil" });
    await fireEvent.input(name, { target: { value: "Maison" } });
    await fireEvent.change(name, { target: { value: "Maison" } });
    await vi.waitFor(() => expect(backend.config.layout.profile?.name).toBe("Maison"));
  });
});
