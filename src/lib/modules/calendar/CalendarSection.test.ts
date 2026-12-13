import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fail, type FakeBackend } from "../../testing/fakeBackend";
import { useFakeBackend } from "../../testing/vitest";
import CalendarSection from "./CalendarSection.svelte";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));

let backend: FakeBackend;
let email: string | null;
let finishLogin: (() => void) | null;
let gmailEmail: string | null;

beforeEach(() => {
  email = null;
  gmailEmail = null;
  finishLogin = null;
  backend = useFakeBackend({
    calendar_account: () => (email ? { email } : null),
    gmail_account: () => (gmailEmail ? { email: gmailEmail } : null),
    calendar_connect: ({ clientSecret }) => {
      if (clientSecret === "mauvais") {
        return fail("invalid_input", "identifiant OAuth incorrect");
      }
      return new Promise((resolve) => {
        finishLogin = () => resolve({ email: "moi@example.com" });
      });
    },
    calendar_disconnect: () => {
      email = null;
    },
  });
});

async function fill(secret: string) {
  await fireEvent.input(await screen.findByLabelText("ID client"), {
    target: { value: "123.apps.googleusercontent.com" },
  });
  await fireEvent.input(screen.getByLabelText("Code secret du client"), {
    target: { value: secret },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Se connecter avec Google" }));
}

describe("CalendarSection", () => {
  it("n'active le bouton de connexion qu'avec les deux champs remplis", async () => {
    render(CalendarSection);
    const submit = await screen.findByRole("button", { name: "Se connecter avec Google" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    await fireEvent.input(screen.getByLabelText("ID client"), { target: { value: "123" } });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    await fireEvent.input(screen.getByLabelText("Code secret du client"), {
      target: { value: "GOCSPX" },
    });
    expect((submit as HTMLButtonElement).disabled).toBe(false);
  });

  it("attend la connexion dans le navigateur, puis affiche le compte", async () => {
    render(CalendarSection);
    await fill("GOCSPX-secret");
    expect(backend.callsTo("calendar_connect")).toContainEqual({
      clientId: "123.apps.googleusercontent.com",
      clientSecret: "GOCSPX-secret",
    });
    expect(await screen.findByText(/navigateur qui vient de s'ouvrir/)).toBeTruthy();

    finishLogin!();
    expect(await screen.findByText("moi@example.com")).toBeTruthy();
  });

  it("affiche l'erreur renvoyée par Google", async () => {
    render(CalendarSection);
    await fill("mauvais");
    expect(await screen.findByText(/identifiant OAuth incorrect/)).toBeTruthy();
  });

  it("ouvre le guide dans le navigateur", async () => {
    render(CalendarSection);
    await fireEvent.click(await screen.findByRole("button", { name: /Guide pas à pas/ }));
    expect(backend.callsTo("launcher_launch").length).toBe(1);
  });

  it("autorise l'agenda avec la connexion Gmail existante, sans identifiant", async () => {
    gmailEmail = "moi@gmail.com";
    render(CalendarSection);
    await fireEvent.click(await screen.findByRole("button", { name: "Autoriser l'agenda" }));
    expect(backend.callsTo("calendar_connect")).toContainEqual({
      clientId: "",
      clientSecret: "",
    });
    finishLogin!();
    expect(await screen.findByText("moi@example.com")).toBeTruthy();
  });

  it("déconnecte le compte", async () => {
    email = "moi@example.com";
    render(CalendarSection);
    await fireEvent.click(await screen.findByRole("button", { name: "Se déconnecter" }));
    await fireEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(backend.callsTo("calendar_disconnect").length).toBe(1);
  });
});
