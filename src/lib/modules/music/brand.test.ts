import { describe, expect, it } from "vitest";
import { DEFAULT_SOURCE_COLOR, sourceBrand, sourceColor } from "./brand";

describe("couleur de la source", () => {
  it("reconnaît les applications", () => {
    expect(sourceBrand({ source: "Spotify" })?.name).toBe("Spotify");
    expect(sourceBrand({ source: "Deezer" })?.name).toBe("Deezer");
    expect(sourceBrand({ source: "Apple Music" })?.name).toBe("Apple Music");
    expect(sourceBrand({ source: "iTunes" })?.name).toBe("Apple Music");
    expect(sourceBrand({ source: "VLC" })?.name).toBe("VLC");
  });

  it("préfère le site au navigateur", () => {
    expect(sourceBrand({ source: "Chrome", site: "YouTube" })?.name).toBe("YouTube");
    expect(sourceBrand({ source: "Firefox", site: "Twitch" })?.name).toBe("Twitch");
    expect(sourceBrand({ source: "Edge", site: "YouTube Music" })?.name).toBe("YouTube Music");
  });

  it("rouge pour YouTube, vert pour Spotify", () => {
    expect(sourceColor({ source: "Chrome", site: "YouTube" })).toBe("#ff0033");
    expect(sourceColor({ source: "Spotify" })).toBe("#1ed760");
  });

  it("garde la couleur par défaut pour une source inconnue", () => {
    expect(sourceBrand({ source: "Chrome", site: null })).toBeNull();
    expect(sourceColor({ source: "Lecteur" })).toBe(DEFAULT_SOURCE_COLOR);
    expect(sourceColor({ source: "" })).toBe(DEFAULT_SOURCE_COLOR);
  });

  it("ne prend pas « vlc » au milieu d'un mot", () => {
    expect(sourceBrand({ source: "Clvlcx" })).toBeNull();
  });
});
