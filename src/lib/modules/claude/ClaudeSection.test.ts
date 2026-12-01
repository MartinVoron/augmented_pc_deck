import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaudeStatus } from ".";
import ClaudeSection from "./ClaudeSection.svelte";

import type { FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;

let status: ClaudeStatus;

beforeEach(() => {
  status = {
    server: { state: "listening" },
    port: 47821,
    scriptPath: "C:\\Users\\moi\\AppData\\Roaming\\deck\\claude-hook.ps1",
    scriptInstalled: false,
    settingsSnippet: '{ "hooks": {} }',
    settingsFile: "%USERPROFILE%\\.claude\\settings.json",
  };
  const install = () => (status = { ...status, scriptInstalled: true });
  backend = useFakeBackend({
    claude_status: () => status,
    claude_install_hook: install,
    claude_regenerate_token: install,
  });
});

describe("ClaudeSection", () => {
  it("crée le script puis permet de copier les réglages", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(ClaudeSection);

    const copy = await screen.findByRole("button", { name: /Copier le bloc/ });
    expect((copy as HTMLButtonElement).disabled).toBe(true);

    await fireEvent.click(screen.getByRole("button", { name: /Créer le script/ }));
    expect(backend.callsTo("claude_install_hook")).toHaveLength(1);
    expect(await screen.findByText(/claude-hook.ps1/)).toBeTruthy();

    await fireEvent.click(copy);
    expect(writeText).toHaveBeenCalledWith('{ "hooks": {} }');
    expect(await screen.findByText(/Copié/)).toBeTruthy();
  });

  it("explique un serveur qui n'a pas démarré", async () => {
    status.server = { state: "failed", error: "le port 47821 est indisponible" };
    render(ClaudeSection);

    expect((await screen.findByRole("alert")).textContent).toContain("port 47821");
  });

  it("régénère le jeton après confirmation", async () => {
    render(ClaudeSection);

    await fireEvent.click(await screen.findByRole("button", { name: /Régénérer le jeton/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(backend.callsTo("claude_regenerate_token")).toHaveLength(1);
    expect(await screen.findByText("Nouveau jeton créé.")).toBeTruthy();
  });
});
