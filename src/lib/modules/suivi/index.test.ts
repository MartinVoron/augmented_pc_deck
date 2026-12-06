import { describe, expect, it } from "vitest";
import {
  addProject,
  formatTotal,
  removeProject,
  renameProject,
  startTracking,
  stopTracking,
  totalMs,
  type SuiviState,
  type TrackedProject,
} from ".";

const projects: TrackedProject[] = [
  { id: "projet-1", name: "Deck", totalMs: 60_000 },
  { id: "projet-2", name: "Site", totalMs: 0 },
];
const idle: SuiviState = { projects, tracking: null };

describe("suivi du temps", () => {
  it("ajoute un projet et ignore un nom vide", () => {
    expect(addProject(projects, "  Vidéo ")).toEqual([
      ...projects,
      { id: "projet-3", name: "Vidéo", totalMs: 0 },
    ]);
    expect(addProject(projects, "   ")).toBe(projects);
  });

  it("renomme un projet, un nom vide ne change rien", () => {
    expect(renameProject(projects, "projet-2", " Blog ")[1].name).toBe("Blog");
    expect(renameProject(projects, "projet-2", "")).toBe(projects);
  });

  it("démarre le suivi et ajoute le temps du projet précédent au cumul", () => {
    const first = startTracking(idle, "projet-1", 1_000_000);
    expect(first.tracking).toEqual({ projectId: "projet-1", startedAt: 1_000_000 });

    const second = startTracking(first, "projet-2", 1_000_000 + 5 * 60_000);
    expect(second.tracking).toEqual({ projectId: "projet-2", startedAt: 1_300_000 });
    expect(second.projects[0].totalMs).toBe(60_000 + 5 * 60_000);
    expect(second.projects[1].totalMs).toBe(0);
  });

  it("ne redémarre pas le projet déjà suivi ni un projet inconnu", () => {
    const running = startTracking(idle, "projet-1", 1_000);
    expect(startTracking(running, "projet-1", 9_000)).toBe(running);
    expect(startTracking(idle, "inconnu", 9_000)).toBe(idle);
  });

  it("arrête le suivi et garde le temps écoulé", () => {
    const running = startTracking(idle, "projet-2", 0);
    const stopped = stopTracking(running, 90_000);
    expect(stopped.tracking).toBeNull();
    expect(stopped.projects[1].totalMs).toBe(90_000);
    expect(stopTracking(idle, 90_000)).toBe(idle);
  });

  it("compte la session en cours dans le total, sans jamais être négatif", () => {
    const running = startTracking(idle, "projet-1", 10_000);
    expect(totalMs(projects[0], running.tracking, 40_000)).toBe(60_000 + 30_000);
    expect(totalMs(projects[1], running.tracking, 40_000)).toBe(0);
    expect(totalMs(projects[0], running.tracking, 5_000)).toBe(60_000);
  });

  it("supprime un projet et arrête son suivi", () => {
    const running = startTracking(idle, "projet-1", 0);
    const after = removeProject(running, "projet-1");
    expect(after.projects.map((p) => p.id)).toEqual(["projet-2"]);
    expect(after.tracking).toBeNull();
    expect(removeProject(running, "projet-2").tracking).toEqual(running.tracking);
  });

  it("formate la durée en minutes ou en heures", () => {
    expect(formatTotal(0)).toBe("0 min");
    expect(formatTotal(45 * 60_000 + 59_000)).toBe("45 min");
    expect(formatTotal(2 * 3_600_000 + 5 * 60_000)).toBe("2 h 05");
  });
});
