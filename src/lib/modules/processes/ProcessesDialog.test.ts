import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { filterProcesses, sortProcesses, type ProcessInfo } from ".";
import ProcessesDialog from "./ProcessesDialog.svelte";

import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;
const MO = 1024 ** 2;

const list: ProcessInfo[] = [
  { pid: 10, name: "chrome.exe", cpu: 4.2, memory: 900 * MO },
  { pid: 20, name: "Code.exe", cpu: 12.5, memory: 600 * MO },
  { pid: 30, name: "svchost.exe", cpu: 0.1, memory: 20 * MO },
];

function names(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector(".name")?.textContent ?? "");
}

describe("ProcessesDialog", () => {
  beforeEach(() => {
    backend = useFakeBackend({
      processes_list: list,
      processes_kill: ({ name }) =>
        name === "svchost.exe" ? fail("permission_denied", "Windows refuse d'arrêter") : undefined,
    });
  });

  it("trie par mémoire puis par processeur, et filtre par nom", async () => {
    render(ProcessesDialog, { onclose: () => {} });
    await screen.findByText("chrome.exe");
    expect(names()).toEqual(["chrome.exe", "Code.exe", "svchost.exe"]);

    await fireEvent.click(screen.getByRole("button", { name: "Processeur" }));
    expect(names()).toEqual(["Code.exe", "chrome.exe", "svchost.exe"]);

    await fireEvent.input(screen.getByRole("textbox", { name: "Filtrer par nom" }), {
      target: { value: "CODE" },
    });
    expect(names()).toEqual(["Code.exe"]);
  });

  it("arrête un processus seulement après confirmation", async () => {
    render(ProcessesDialog, { onclose: () => {} });
    await fireEvent.click(await screen.findByRole("button", { name: "Arrêter chrome.exe" }));
    expect(backend.callsTo("processes_kill")).toEqual([]);

    await fireEvent.click(screen.getByRole("button", { name: "Oui, arrêter" }));
    expect(backend.callsTo("processes_kill")).toContainEqual({ pid: 10, name: "chrome.exe" });
    expect((await screen.findByRole("status")).textContent).toContain("a été arrêté");
  });

  it("affiche un message si Windows refuse", async () => {
    render(ProcessesDialog, { onclose: () => {} });
    const row = (await screen.findByText("svchost.exe")).closest("tr") as HTMLElement;
    await fireEvent.click(within(row).getByRole("button", { name: /Arrêter/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Oui, arrêter" }));

    expect((await screen.findByRole("alert")).textContent).toContain("Windows refuse");
  });

  it("trie par nom sans tenir compte des majuscules", () => {
    expect(sortProcesses(list, "name", "asc").map((p) => p.name)).toEqual([
      "chrome.exe",
      "Code.exe",
      "svchost.exe",
    ]);
    expect(filterProcesses(list, "  ")).toBe(list);
  });
});
