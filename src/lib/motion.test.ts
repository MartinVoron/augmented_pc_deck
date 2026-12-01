import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DURATION, springCalm, springOut, toCssLinear } from "./motion";

const theme = readFileSync(resolve(__dirname, "theme.css"), "utf8");

/** Valeur d'une variable du thème par défaut (:root), sans les espaces. */
function variable(name: string): string {
  const match = new RegExp(`${name}:\\s*([^;]+);`).exec(theme);
  return (match?.[1] ?? "").replace(/\s+/g, "");
}

describe("mouvement Ressort", () => {
  it("part vite, dépasse un peu la cible puis s'y pose", () => {
    expect(springOut(0)).toBe(0);
    expect(springOut(1)).toBe(1);
    // Départ rapide : déjà un tiers du chemin au premier douzième.
    expect(springOut(1 / 12)).toBeGreaterThan(0.3);
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => springOut(i / 100)));
    expect(peak).toBeGreaterThan(1.02);
    expect(peak).toBeLessThan(1.08);
  });

  it("se pose sans dépasser pour les fermetures", () => {
    const values = Array.from({ length: 101 }, (_, i) => springCalm(i / 100));
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(values.every((v, i) => i === 0 || v >= values[i - 1])).toBe(true);
  });

  it("theme.css reprend les courbes et les durées de motion.ts", () => {
    expect(variable("--spring")).toBe(toCssLinear(springOut).replace(/\s+/g, ""));
    expect(variable("--spring-calm")).toBe(toCssLinear(springCalm).replace(/\s+/g, ""));
    expect(variable("--duration-press")).toBe(`${DURATION.press}ms`);
    expect(variable("--duration-fade")).toBe(`${DURATION.fade}ms`);
    expect(variable("--duration-move")).toBe(`${DURATION.move}ms`);
    expect(variable("--duration-close")).toBe(`${DURATION.close}ms`);
    expect(variable("--stagger")).toBe(`${DURATION.stagger}ms`);
  });
});
