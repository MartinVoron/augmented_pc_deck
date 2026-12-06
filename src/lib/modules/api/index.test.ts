import { describe, expect, it } from "vitest";
import { displayName, formatValue, isValidPath, valueAt } from ".";

const reponse = {
  main: { temp: 12.5, humide: false },
  items: [{ name: "premier" }, { name: "second" }],
  vide: null,
};

describe("valueAt", () => {
  it("suit un chemin pointé dans les objets et les listes", () => {
    expect(valueAt(reponse, "main.temp")).toBe(12.5);
    expect(valueAt(reponse, "items.1.name")).toBe("second");
  });

  it("renvoie la réponse entière pour un chemin vide", () => {
    expect(valueAt(reponse, "")).toBe(reponse);
    expect(valueAt(reponse, "  ")).toBe(reponse);
  });

  it("renvoie undefined quand le chemin n'existe pas", () => {
    expect(valueAt(reponse, "main.absent")).toBeUndefined();
    expect(valueAt(reponse, "items.5.name")).toBeUndefined();
    expect(valueAt(reponse, "main.temp.x")).toBeUndefined();
    expect(valueAt(reponse, "toString")).toBeUndefined();
  });

  it("garde null comme valeur valide", () => {
    expect(valueAt(reponse, "vide")).toBeNull();
  });
});

describe("isValidPath", () => {
  it("refuse les morceaux vides", () => {
    expect(isValidPath("")).toBe(true);
    expect(isValidPath("a.b.0")).toBe(true);
    expect(isValidPath("a..b")).toBe(false);
    expect(isValidPath("a.")).toBe(false);
  });
});

describe("formatValue", () => {
  it("formate les nombres à la française et les booléens en Oui / Non", () => {
    expect(formatValue(1234.567).replace(/\s/gu, " ")).toBe("1 234,57");
    expect(formatValue(true)).toBe("Oui");
    expect(formatValue(false)).toBe("Non");
  });

  it("affiche les textes tels quels et les objets en JSON", () => {
    expect(formatValue("Caen")).toBe("Caen");
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
    expect(formatValue(null)).toBe("null");
  });
});

describe("displayName", () => {
  it("prend le libellé, sinon l'hôte de l'adresse", () => {
    expect(displayName("https://api.exemple.fr/v1/x", "Température")).toBe("Température");
    expect(displayName("https://api.exemple.fr/v1/x", "  ")).toBe("api.exemple.fr");
    expect(displayName("pas une adresse")).toBe("pas une adresse");
  });
});
