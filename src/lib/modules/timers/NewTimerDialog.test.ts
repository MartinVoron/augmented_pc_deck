import { fireEvent, render, screen } from "@testing-library/svelte";
import { describe, expect, it, vi } from "vitest";
import NewTimerDialog from "./NewTimerDialog.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

describe("NewTimerDialog", () => {
  it("crée un minuteur avec la durée préréglée et le nom saisi", async () => {
    const onsave = vi.fn();
    render(NewTimerDialog, { onsave, onclose: () => {} });
    await fireEvent.input(screen.getByRole("textbox", { name: "Nom" }), {
      target: { value: "  Thé " },
    });
    await fireEvent.click(screen.getByRole("button", { name: "Créer" }));
    expect(onsave).toHaveBeenCalledWith("Thé", 5 * 60);
  });

  it("utilise un nom par défaut quand le nom est vide", async () => {
    const onsave = vi.fn();
    render(NewTimerDialog, { onsave, onclose: () => {} });
    await fireEvent.click(screen.getByRole("button", { name: "25 min" }));
    await fireEvent.click(screen.getByRole("button", { name: "Créer" }));
    expect(onsave).toHaveBeenCalledWith("Minuteur 25 min", 25 * 60);
  });

  it("additionne minutes et secondes", async () => {
    const onsave = vi.fn();
    render(NewTimerDialog, { onsave, onclose: () => {} });
    const [minutes, seconds] = screen.getAllByRole("spinbutton");
    await fireEvent.input(minutes, { target: { value: "2" } });
    await fireEvent.input(seconds, { target: { value: "30" } });
    await fireEvent.click(screen.getByRole("button", { name: "Créer" }));
    expect(onsave).toHaveBeenCalledWith("Minuteur 2 min", 150);
  });

  it("refuse une durée nulle, puis une durée au-delà de 24 heures", async () => {
    const onsave = vi.fn();
    render(NewTimerDialog, { onsave, onclose: () => {} });
    const [minutes] = screen.getAllByRole("spinbutton");
    await fireEvent.input(minutes, { target: { value: "0" } });
    expect((screen.getByRole("button", { name: "Créer" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(screen.getByText(/comprise entre 1 seconde et 24 heures/)).toBeTruthy();

    await fireEvent.input(minutes, { target: { value: "1441" } });
    expect((screen.getByRole("button", { name: "Créer" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(onsave).not.toHaveBeenCalled();
  });

  it("ferme avec Annuler", async () => {
    const onclose = vi.fn();
    render(NewTimerDialog, { onsave: () => {}, onclose });
    await fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    expect(onclose).toHaveBeenCalled();
  });
});
