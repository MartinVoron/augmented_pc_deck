import { describe, expect, it } from "vitest";
import {
  addHabit,
  dayKey,
  previousDay,
  removeHabit,
  renameHabit,
  streak,
  toggleHabit,
  type Habit,
} from ".";

const habits: Habit[] = [
  { id: "habitude-1", name: "Méditer", days: ["2026-12-03", "2026-12-04"] },
  { id: "habitude-2", name: "Marcher", days: [] },
];

describe("dayKey et previousDay", () => {
  it("donne une date locale AAAA-MM-JJ", () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("passe au mois et à l'année précédents", () => {
    expect(previousDay("2026-03-01")).toBe("2026-02-28");
    expect(previousDay("2026-01-01")).toBe("2025-12-31");
  });
});

describe("streak", () => {
  it("compte les jours consécutifs jusqu'à aujourd'hui", () => {
    expect(streak(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05")).toBe(3);
  });

  it("garde la série d'hier tant qu'aujourd'hui n'est pas coché", () => {
    expect(streak(["2026-12-03", "2026-12-04"], "2026-12-05")).toBe(2);
  });

  it("se coupe après un jour manqué", () => {
    expect(streak(["2026-12-01", "2026-12-03", "2026-12-04"], "2026-12-04")).toBe(2);
  });

  it("vaut 0 sans coche récente", () => {
    expect(streak(["2026-11-01"], "2026-12-05")).toBe(0);
    expect(streak([], "2026-12-05")).toBe(0);
  });
});

describe("modifier la liste", () => {
  it("ajoute une habitude sans espaces autour, ignore un nom vide", () => {
    expect(addHabit(habits, "  Lire ")).toEqual([
      ...habits,
      { id: "habitude-3", name: "Lire", days: [] },
    ]);
    expect(addHabit(habits, "   ")).toBe(habits);
  });

  it("renomme une habitude, un nom vide ne change rien", () => {
    expect(renameHabit(habits, "habitude-2", "Marche rapide")[1].name).toBe("Marche rapide");
    expect(renameHabit(habits, "habitude-2", " ")).toBe(habits);
  });

  it("supprime une habitude", () => {
    expect(removeHabit(habits, "habitude-1").map((h) => h.id)).toEqual(["habitude-2"]);
  });

  it("coche puis décoche le jour donné", () => {
    const checked = toggleHabit(habits, "habitude-2", "2026-12-05");
    expect(checked[1].days).toEqual(["2026-12-05"]);
    expect(toggleHabit(checked, "habitude-2", "2026-12-05")[1].days).toEqual([]);
  });
});
