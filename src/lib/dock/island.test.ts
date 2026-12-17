import { describe, expect, it } from "vitest";
import { BOUNCE_ROOM, NOTCH_DEPTH, NOTCH_EAR, NOTCH_LENGTH, NOTCH_OPEN_EAR } from ".";
import {
  CORNER_OPEN,
  earFor,
  foldedSize,
  notchPath,
  notchTrace,
  openSize,
  outlineSize,
  windowForPanel,
} from "./island";

describe("géométrie de l'encoche", () => {
  it("laisse la place des oreilles dans la fenêtre repliée", () => {
    expect(foldedSize("top")).toEqual({
      width: NOTCH_LENGTH - 2 * NOTCH_EAR,
      height: NOTCH_DEPTH,
    });
    expect(foldedSize("right")).toEqual({
      width: NOTCH_DEPTH,
      height: NOTCH_LENGTH - 2 * NOTCH_EAR,
    });
    expect(foldedSize("bottom", 300).width).toBe(300 - 2 * NOTCH_EAR);
  });

  it("retrouve le panneau dans la fenêtre demandée au Rust", () => {
    const panel = { width: 640, height: 360 };
    for (const edge of ["top", "bottom", "left", "right"] as const) {
      expect(openSize(edge, windowForPanel(edge, panel))).toEqual(panel);
    }
    expect(windowForPanel("top", panel)).toEqual({
      width: 640 + 2 * NOTCH_OPEN_EAR + BOUNCE_ROOM,
      height: 360 + BOUNCE_ROOM,
    });
  });

  it("ne rapetisse jamais sous l'encoche repliée", () => {
    expect(openSize("top", { width: 50, height: 10 })).toEqual(foldedSize("top"));
  });
});

describe("notchPath", () => {
  /** Nombres du tracé, dans l'ordre. */
  const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

  it("part du bord de l'écran et y revient, oreilles comprises", () => {
    const size = foldedSize("top");
    const d = notchPath("top", size);
    expect(d.startsWith("M 0 0 C")).toBe(true);
    expect(d.endsWith(`${size.width + 2 * NOTCH_EAR} 0 Z`)).toBe(true);
    const values = numbers(d);
    const ys = values.filter((_, i) => i % 2 === 1);
    expect(Math.max(...ys)).toBe(NOTCH_DEPTH);
    expect(Math.min(...ys)).toBe(0);
  });

  it("n'a que des courbes et des droites, sans arc : facile à suivre d'un trait", () => {
    const d = notchPath("top", { width: 600, height: 400 });
    expect(d).not.toMatch(/[AQ]/);
    expect(d.match(/C/g)).toHaveLength(4);
  });

  it("repliée, chaque côté est un seul S : épaule puis coin, sans flanc droit", () => {
    const values = numbers(notchPath("top", foldedSize("top")));
    // L'épaule finit au bord de l'encoche, à mi-profondeur, en pente.
    expect(values.slice(6, 8)).toEqual([NOTCH_EAR, NOTCH_DEPTH / 2]);
    expect(values[4]).toBeLessThan(NOTCH_EAR);
    // Le flanc est nul : le coin repart du même point.
    expect(values.slice(8, 10)).toEqual([NOTCH_EAR, NOTCH_DEPTH / 2]);
    // Le coin se couche sur le fond une oreille plus loin.
    expect(values.slice(14, 16)).toEqual([2 * NOTCH_EAR, NOTCH_DEPTH]);
  });

  it("ouverte, reprend la forme de base : petites oreilles, flanc droit, coins de 28 px", () => {
    const size = { width: 600, height: 400 };
    expect(earFor("top", size)).toBe(NOTCH_OPEN_EAR);
    const values = numbers(notchPath("top", size));
    expect(values.slice(6, 8)).toEqual([NOTCH_OPEN_EAR, NOTCH_OPEN_EAR]);
    expect(values.slice(8, 10)).toEqual([NOTCH_OPEN_EAR, 400 - CORNER_OPEN]);
    expect(values.slice(14, 16)).toEqual([NOTCH_OPEN_EAR + CORNER_OPEN, 400]);
  });

  it("reste lisse : chaque raccord garde la même tangente, à toutes les profondeurs", () => {
    for (const height of [32, 40, 64, 90, 200]) {
      const v = numbers(notchPath("top", { width: 400, height }));
      // Poignée avant l'inflexion, inflexion, poignée du coin : alignées (le flanc
      // éventuel est sur la même droite).
      const [ax, ay, bx, by, cx, cy] = [v[4], v[5], v[6], v[7], v[10], v[11]];
      const angle = (x: number, y: number) => Math.atan2(y, x);
      expect(angle(bx - ax, by - ay)).toBeCloseTo(angle(cx - bx, cy - by), 2);
    }
  });

  it("se retourne selon le bord", () => {
    const size = foldedSize("left");
    const left = numbers(notchPath("left", size));
    const right = numbers(notchPath("right", size));
    // Même tracé, en miroir : x devient profondeur - x.
    left.forEach((value, i) => {
      expect(i % 2 === 0 ? NOTCH_DEPTH - right[i] : right[i]).toBeCloseTo(value);
    });
    const bottom = numbers(notchPath("bottom", foldedSize("bottom")));
    expect(bottom.slice(0, 2)).toEqual([0, NOTCH_DEPTH]);
  });
});

describe("encoche de coin", () => {
  it("trace une encoche en L dont le coin intérieur est creusé", () => {
    const d = notchPath("top-left", { width: 160, height: 160 });
    expect(d).toBe(
      "M 0 0 L 120 0 L 120 10 Q 120 32 98 32 L 64 32 A 32 32 0 0 0 32 64 L 32 98 Q 32 120 10 120 L 0 120 Z",
    );
  });

  it("le miroir inverse le balayage de l'arc", () => {
    expect(notchPath("top-right", { width: 160, height: 160 })).toBe(
      "M 160 0 L 40 0 L 40 10 Q 40 32 62 32 L 96 32 A 32 32 0 0 1 128 64 L 128 98 Q 128 120 150 120 L 160 120 Z",
    );
    expect(notchPath("bottom-left", { width: 160, height: 160 })).toBe(
      "M 0 160 L 120 160 L 120 150 Q 120 128 98 128 L 64 128 A 32 32 0 0 1 32 96 L 32 62 Q 32 40 10 40 L 0 40 Z",
    );
  });

  it("encoche ouverte : toute la boîte du panneau, sans découper le L", () => {
    expect(notchPath("top-left", { width: 640, height: 360 })).toBe(
      "M 0 0 L 640 0 L 640 332 Q 640 360 612 360 L 0 360 Z",
    );
    expect(notchPath("top-right", { width: 640, height: 360 })).toBe(
      "M 640 0 L 0 0 L 0 332 Q 0 360 28 360 L 640 360 Z",
    );
  });

  it("encoche ouverte : pas de trait de progression", () => {
    expect(notchTrace("top-left", { width: 640, height: 360 })).toBe("");
  });

  it("le trait de progression ne suit que l'arc", () => {
    expect(notchTrace("top-left", { width: 160, height: 160 })).toBe(
      "M 98 32 L 64 32 A 32 32 0 0 0 32 64 L 32 98 Q 32 120 10 120",
    );
  });
});

describe("outlineSize", () => {
  it("ajoute les oreilles le long du bord, pas en travers", () => {
    const size = { width: 200, height: NOTCH_DEPTH };
    const ear = earFor("top", size);
    expect(outlineSize("top", size)).toEqual({ width: 200 + 2 * ear, height: NOTCH_DEPTH });
    const side = { width: NOTCH_DEPTH, height: 200 };
    const sideEar = earFor("left", side);
    expect(outlineSize("left", side)).toEqual({ width: NOTCH_DEPTH, height: 200 + 2 * sideEar });
    expect(outlineSize("right", side)).toEqual(outlineSize("left", side));
  });

  it("ne change pas la taille d'un coin : pas d'oreilles", () => {
    const corner = { width: 120, height: 120 };
    expect(outlineSize("top-left", corner)).toEqual(corner);
  });
});
