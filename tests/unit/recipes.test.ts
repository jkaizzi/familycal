import { describe, it, expect } from "vitest";
import { findRecipeNode, imageUrlFrom } from "@/lib/recipes";
import { noteFromDescription } from "@/lib/calendar";

describe("findRecipeNode", () => {
  it("finds a top-level Recipe", () => {
    expect(findRecipeNode({ "@type": "Recipe", name: "Tacos" })?.name).toBe("Tacos");
  });

  it("finds a Recipe inside @graph (typical WordPress/Yoast markup)", () => {
    const graph = {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebPage", name: "page" },
        { "@type": ["Recipe", "NewsArticle"], name: "Lasagne" },
      ],
    };
    expect(findRecipeNode(graph)?.name).toBe("Lasagne");
  });

  it("finds a Recipe in a top-level array and rejects pages without one", () => {
    expect(findRecipeNode([{ "@type": "Article" }, { "@type": "Recipe", name: "Soup" }])?.name).toBe("Soup");
    expect(findRecipeNode({ "@type": "Article" })).toBeNull();
    expect(findRecipeNode(null)).toBeNull();
  });
});

describe("imageUrlFrom", () => {
  it("handles string, array, and ImageObject forms", () => {
    expect(imageUrlFrom("https://x/img.jpg")).toBe("https://x/img.jpg");
    expect(imageUrlFrom(["https://x/1.jpg", "https://x/2.jpg"])).toBe("https://x/1.jpg");
    expect(imageUrlFrom({ "@type": "ImageObject", url: "https://x/obj.jpg" })).toBe("https://x/obj.jpg");
    expect(imageUrlFrom([{ url: "https://x/nested.jpg" }])).toBe("https://x/nested.jpg");
    expect(imageUrlFrom(undefined)).toBeNull();
  });
});

describe("noteFromDescription", () => {
  it("strips HTML and entities to a first plain-text line", () => {
    const html =
      "<b>12 PM — midday AC switch</b><ul><li>Turn OFF office AC</li><li>Close the door</li></ul>";
    expect(noteFromDescription(html)).toBe("12 PM — midday AC switch");
  });

  it("decodes entities and truncates long lines", () => {
    expect(noteFromDescription("Bring snacks &amp; drinks")).toBe("Bring snacks & drinks");
    const long = "x".repeat(200);
    expect(noteFromDescription(long)!.length).toBe(88); // 87 chars + ellipsis
  });

  it("returns null for empty or tag-only descriptions", () => {
    expect(noteFromDescription(null)).toBeNull();
    expect(noteFromDescription("<p>  </p>")).toBeNull();
  });
});
