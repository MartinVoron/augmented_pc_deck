import { describe, expect, it } from "vitest";
import { headlines, MAX_FEEDS, parseFeedList, type Feed } from ".";

describe("parseFeedList", () => {
  it("lit une adresse par ligne, sans lignes vides ni doublons", () => {
    const { urls, rejected } = parseFeedList(
      "https://a.fr/rss\n\n  https://b.fr/feed  \nhttps://a.fr/rss\r\n",
    );
    expect(urls).toEqual(["https://a.fr/rss", "https://b.fr/feed"]);
    expect(rejected).toEqual([]);
  });

  it("renvoie à part les adresses qui ne sont pas https", () => {
    const { urls, rejected } = parseFeedList("http://a.fr/rss\nhttps://b.fr/rss\nbonjour");
    expect(urls).toEqual(["https://b.fr/rss"]);
    expect(rejected).toEqual(["http://a.fr/rss", "bonjour"]);
  });

  it("garde au plus dix flux", () => {
    const text = Array.from({ length: 15 }, (_, i) => `https://s${i}.fr/rss`).join("\n");
    expect(parseFeedList(text).urls).toHaveLength(MAX_FEEDS);
  });
});

describe("headlines", () => {
  const feeds: Feed[] = [
    {
      url: "https://a.fr/rss",
      title: "Site A",
      error: null,
      items: [
        { title: "Ancien", link: "https://a.fr/1", published: "2026-12-01T08:00:00Z" },
        { title: "Sans date", link: "", published: null },
      ],
    },
    {
      url: "https://b.fr/rss",
      title: "Site B",
      error: null,
      items: [{ title: "Récent", link: "https://b.fr/1", published: "2026-12-03T08:00:00Z" }],
    },
  ];

  it("trie du plus récent au plus ancien, les articles sans date à la fin", () => {
    expect(headlines(feeds).map((h) => h.title)).toEqual(["Récent", "Ancien", "Sans date"]);
  });

  it("garde le nom du site de chaque article", () => {
    expect(headlines(feeds)[0].site).toBe("Site B");
  });
});
