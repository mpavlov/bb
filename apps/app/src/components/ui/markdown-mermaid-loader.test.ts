// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { settleLazyModules } from "@/test/lazy-modules";

const elkLayouts = vi.hoisted(() => [
  {
    name: "elk",
    algorithm: "elk.layered",
    loader: vi.fn(),
  },
]);

const registerLayoutLoaders = vi.hoisted(() => vi.fn());
const mermaidMock = vi.hoisted(() => ({
  registerLayoutLoaders,
}));

vi.mock("mermaid", () => ({
  default: mermaidMock,
}));

beforeEach(() => {
  vi.resetModules();
  registerLayoutLoaders.mockClear();
  vi.doMock("@mermaid-js/layout-elk", () => ({
    default: elkLayouts,
  }));
});

describe("loadMermaid", () => {
  it("registers ELK layout loaders once even across concurrent loads", async () => {
    const { loadMermaid } = await import("./markdown-mermaid-loader.js");

    const [first, second] = await settleLazyModules(
      Promise.all([loadMermaid(), loadMermaid()]),
    );
    const third = await settleLazyModules(loadMermaid());

    expect(first).toBe(mermaidMock);
    expect(second).toBe(mermaidMock);
    expect(third).toBe(mermaidMock);
    expect(registerLayoutLoaders).toHaveBeenCalledTimes(1);
    expect(registerLayoutLoaders).toHaveBeenCalledWith(elkLayouts);
  });

  it("clears the cached promise after a load failure so a retry can succeed", async () => {
    vi.doMock("@mermaid-js/layout-elk", () => {
      throw new Error("elk chunk failed");
    });
    const { loadMermaid } = await import("./markdown-mermaid-loader.js");

    await expect(settleLazyModules(loadMermaid())).rejects.toThrow();
    expect(registerLayoutLoaders).not.toHaveBeenCalled();

    vi.doMock("@mermaid-js/layout-elk", () => ({
      default: elkLayouts,
    }));
    const recovered = await settleLazyModules(loadMermaid());
    expect(recovered).toBe(mermaidMock);
    expect(registerLayoutLoaders).toHaveBeenCalledTimes(1);
    expect(registerLayoutLoaders).toHaveBeenCalledWith(elkLayouts);
  });
});
