import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockDocIndex } from "../setup.js";
const mockGetIndex = vi.fn();

vi.mock("../../src/doc-index.js", () => ({
  getIndex: mockGetIndex,
}));
const { searchDocTool } = await import("../../src/tools/search-doc.js");

describe("searchDocTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("metadata", () => {
    it("should have correct name", () => {
      expect(searchDocTool.name).toBe("search_doc");
    });

    it("should have description", () => {
      expect(searchDocTool.description).toBeDefined();
      expect(typeof searchDocTool.description).toBe("string");
    });

    it("should have schema defined", () => {
      expect(searchDocTool.schema).toBeDefined();
      expect(searchDocTool.schema.query).toBeDefined();
    });
  });

  describe("handler - exact matches", () => {
    it("should return exact match with all paths", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d", "v3/classes/class_node3d"]],
        ["class_node2d", ["classes/class_node2d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "class_node3d" });

      expect(result.content[0].type).toBe("text");
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed).toEqual({
        name: "class_node3d",
        paths: ["classes/class_node3d", "v3/classes/class_node3d"],
      });
    });

    it("should normalize query before search", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({
        query: "  Class_Node3D.rst  ",
      });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.name).toBe("class_node3d");
    });

    it("should sort paths alphabetically", async () => {
      const index = createMockDocIndex([
        [
          "intro",
          ["v4/intro", "reference/intro", "tutorials/intro", "v3/intro"],
        ],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "intro" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.paths).toEqual([
        "reference/intro",
        "tutorials/intro",
        "v3/intro",
        "v4/intro",
      ]);
    });
  });

  describe("handler - partial matches", () => {
    it("should return partial matches when no exact match", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
        ["class_node2d", ["classes/class_node2d"]],
        ["class_node", ["classes/class_node"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "node" });
      const parsed = JSON.parse(result.content[0].text);

      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(3);
      expect(parsed.map((item: { name: string }) => item.name)).toEqual([
        "class_node",
        "class_node2d",
        "class_node3d",
      ]);
    });

    it("should include all paths for each partial match", async () => {
      const index = createMockDocIndex([
        ["node_basics", ["tutorials/node_basics", "v3/tutorials/node_basics"]],
        ["node_advanced", ["tutorials/node_advanced"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "node" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed).toEqual([
        {
          name: "node_advanced",
          paths: ["tutorials/node_advanced"],
        },
        {
          name: "node_basics",
          paths: ["tutorials/node_basics", "v3/tutorials/node_basics"],
        },
      ]);
    });

    it("should sort partial matches alphabetically by name", async () => {
      const index = createMockDocIndex([
        ["zebra_class", ["classes/zebra_class"]],
        ["alpha_class", ["classes/alpha_class"]],
        ["middle_class", ["classes/middle_class"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "class" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.map((item: { name: string }) => item.name)).toEqual([
        "alpha_class",
        "middle_class",
        "zebra_class",
      ]);
    });
  });

  describe("handler - no matches", () => {
    it("should return 'No matches found' message", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
        ["class_node2d", ["classes/class_node2d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "nonexistent" });

      expect(result.content[0].text).toBe(
        "No matches found for 'nonexistent'."
      );
    });

    it("should not have isError flag for no matches", async () => {
      const index = createMockDocIndex([]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "anything" });

      expect("isError" in result).toBe(false);
    });
  });

  describe("handler - query validation", () => {
    it("should return error for empty query", async () => {
      const result = await searchDocTool.handler({ query: "" });

      expect(result).toMatchObject({
        isError: true,
      });
      expect(result.content[0].text).toContain("Error:");
    });

    it("should return error for whitespace-only query", async () => {
      const result = await searchDocTool.handler({ query: "   " });

      expect(result).toMatchObject({
        isError: true,
      });
      expect(result.content[0].text).toContain("Error:");
    });
  });

  describe("handler - index errors", () => {
    it("should return error when index fetch fails", async () => {
      mockGetIndex.mockRejectedValueOnce(new Error("Failed to fetch index"));
      const result = await searchDocTool.handler({ query: "class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      expect(result.content[0].text).toContain("Failed to fetch index");
    });

    it("should handle non-Error exceptions from index", async () => {
      mockGetIndex.mockRejectedValueOnce("String error");
      const result = await searchDocTool.handler({ query: "test" });

      expect(result).toMatchObject({
        isError: true,
      });
      expect(result.content[0].text).toContain("String error");
    });
  });

  describe("handler - edge cases", () => {
    it("should handle empty index", async () => {
      const index = createMockDocIndex([]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "anything" });

      expect(result.content[0].text).toBe("No matches found for 'anything'.");
    });

    it("should handle single character query", async () => {
      const index = createMockDocIndex([
        ["a", ["classes/a"]],
        ["b_class", ["classes/b_class"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "a" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.name).toBe("a");
      expect(parsed.paths).toEqual(["classes/a"]);
    });

    it("should handle special characters in query", async () => {
      const index = createMockDocIndex([
        ["node3d", ["classes/node3d"]],
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "node3d" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.name).toBe("node3d");
      expect(parsed.paths).toEqual(["classes/node3d"]);
    });

    it("should preserve exact match even if partial matches exist", async () => {
      const index = createMockDocIndex([
        ["node", ["classes/node"]],
        ["node3d", ["classes/node3d"]],
        ["node2d", ["classes/node2d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "node" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed).toHaveProperty("name", "node");
      expect(parsed).toHaveProperty("paths");
    });

    it("should handle case-insensitive search", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockGetIndex.mockResolvedValueOnce(index);
      const result = await searchDocTool.handler({ query: "CLASS_NODE3D" });
      const parsed = JSON.parse(result.content[0].text);

      expect(parsed.name).toBe("class_node3d");
    });
  });
});
