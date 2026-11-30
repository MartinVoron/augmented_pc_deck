import { describe, expect, it } from "vitest";
import { timeAgo } from "./timeAgo";

describe("timeAgo", () => {
  it("écrit le temps écoulé en court", () => {
    const now = Date.parse("2026-11-27T12:00:00Z");
    expect(timeAgo("2026-11-27T11:59:40Z", now)).toBe("à l'instant");
    expect(timeAgo("2026-11-27T11:55:00Z", now)).toBe("5 min");
    expect(timeAgo("2026-11-27T09:00:00Z", now)).toBe("3 h");
    expect(timeAgo("2026-11-25T12:00:00Z", now)).toBe("2 j");
  });

  it("accepte aussi une date en millisecondes", () => {
    const now = Date.parse("2026-11-27T12:00:00Z");
    expect(timeAgo(Date.parse("2026-11-27T11:55:00Z"), now)).toBe("5 min");
  });
});
