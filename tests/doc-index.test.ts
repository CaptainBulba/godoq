import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
global.fetch = vi.fn() as any;
describe("doc-index", () => {
  let getIndex: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    const module = await import("../src/doc-index.js");

    getIndex = module.getIndex;
  });

  afterEach(() => {
    vi.resetModules();
  });

  describe("getIndex", () => {
    it("should fetch and build index from GitHub API", async () => {
      const mockTree = {
        tree: [
          { path: "classes/class_node3d.rst", type: "blob" },
          { path: "classes/class_node2d.rst", type: "blob" },
          { path: "tutorials/intro.rst", type: "blob" },
          { path: "README.md", type: "blob" },
          { path: "classes", type: "tree" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/git/trees/master?recursive=1")
      );
      expect(index.get("class_node3d")).toEqual(["classes/class_node3d"]);
      expect(index.get("class_node2d")).toEqual(["classes/class_node2d"]);
      expect(index.get("intro")).toEqual(["tutorials/intro"]);
      expect(index.has("README")).toBe(false);
      expect(index.has("classes")).toBe(false);
    });

    it("should handle multiple paths for same filename", async () => {
      const mockTree = {
        tree: [
          { path: "v3/tutorials/intro.rst", type: "blob" },
          { path: "v4/tutorials/intro.rst", type: "blob" },
          { path: "reference/intro.rst", type: "blob" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();
      const introPaths = index.get("intro");

      expect(introPaths).toHaveLength(3);
      expect(introPaths).toContain("v3/tutorials/intro");
      expect(introPaths).toContain("v4/tutorials/intro");
      expect(introPaths).toContain("reference/intro");
    });

    it("should only include .rst files", async () => {
      const mockTree = {
        tree: [
          { path: "classes/class_node3d.rst", type: "blob" },
          { path: "README.md", type: "blob" },
          { path: "image.png", type: "blob" },
          { path: "script.py", type: "blob" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.size).toBe(1);
      expect(index.has("class_node3d")).toBe(true);
      expect(index.has("README")).toBe(false);
      expect(index.has("image")).toBe(false);
      expect(index.has("script")).toBe(false);
    });

    it("should only include blob entries", async () => {
      const mockTree = {
        tree: [
          { path: "classes/class_node3d.rst", type: "blob" },
          { path: "classes", type: "tree" },
          { path: "tutorials.rst", type: "tree" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.size).toBe(1);
      expect(index.has("class_node3d")).toBe(true);
      expect(index.has("classes")).toBe(false);
      expect(index.has("tutorials")).toBe(false);
    });

    it("should strip .rst extension from paths and filenames", async () => {
      const mockTree = {
        tree: [{ path: "classes/class_node3d.rst", type: "blob" }],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.get("class_node3d")).toEqual(["classes/class_node3d"]);
      expect(index.has("class_node3d.rst")).toBe(false);
    });

    it("should extract filename from nested paths", async () => {
      const mockTree = {
        tree: [{ path: "a/b/c/d/e/filename.rst", type: "blob" }],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.get("filename")).toEqual(["a/b/c/d/e/filename"]);
    });
    it("should throw error on fetch failure", async () => {
      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
      } as Response);
      await expect(getIndex()).rejects.toThrow(
        "Failed to fetch tree: 500 - Internal Server Error"
      );
    });

    it("should throw error on network failure", async () => {
      vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Network error"));
      await expect(getIndex()).rejects.toThrow("Network error");
    });

    it("should handle empty tree", async () => {
      const mockTree = {
        tree: [],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.size).toBe(0);
    });

    it("should cache index after first fetch", async () => {
      const mockTree = {
        tree: [{ path: "classes/class_node3d.rst", type: "blob" }],
      };

      vi.mocked(global.fetch).mockResolvedValue({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index1 = await getIndex();
      const index2 = await getIndex();

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(index1).toBe(index2);
    });

    it("should use API_BASE and branch from config", async () => {
      const mockTree = { tree: [] };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      await getIndex();
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          "https://api.github.com/repos/godotengine/godot-docs/git/trees/"
        )
      );
    });

    it("should build index with correct structure", async () => {
      const mockTree = {
        tree: [
          { path: "tutorials/basics/intro.rst", type: "blob" },
          { path: "classes/class_node3d.rst", type: "blob" },
          { path: "classes/class_node2d.rst", type: "blob" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index).toBeInstanceOf(Map);
      for (const [filename, paths] of index) {
        expect(typeof filename).toBe("string");
        expect(Array.isArray(paths)).toBe(true);
        expect(paths.every((p: string) => typeof p === "string")).toBe(true);
      }
    });

    it("should handle files with same name in different directories", async () => {
      const mockTree = {
        tree: [
          { path: "v3/getting_started/index.rst", type: "blob" },
          { path: "v4/getting_started/index.rst", type: "blob" },
          { path: "tutorials/index.rst", type: "blob" },
          { path: "classes/index.rst", type: "blob" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();
      const indexPaths = index.get("index");

      expect(indexPaths).toHaveLength(4);
      expect(indexPaths).toContain("v3/getting_started/index");
      expect(indexPaths).toContain("v4/getting_started/index");
      expect(indexPaths).toContain("tutorials/index");
      expect(indexPaths).toContain("classes/index");
    });

    it("should handle malformed tree data gracefully", async () => {
      const mockTree = {
        tree: [
          { path: "valid.rst", type: "blob" },
          { path: "", type: "blob" },
          { path: ".rst", type: "blob" },
        ],
      };

      vi.mocked(global.fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => mockTree,
      } as Response);
      const index = await getIndex();

      expect(index.has("valid")).toBe(true);
    });
  });
});
