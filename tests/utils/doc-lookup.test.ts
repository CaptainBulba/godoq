import { describe, it, expect } from "vitest";
import {
  normalizeQuery,
  normalizeDocPath,
  findPartialMatches,
} from "../../src/utils/doc-lookup.js";
import { ERROR_MESSAGES } from "../../src/config.js";
import { createMockDocIndex } from "../setup.js";
describe("normalizeQuery", () => {
  it("should normalize query to lowercase and trim whitespace", () => {
    expect(normalizeQuery("  Command_Line_Tutorial  ")).toBe(
      "command_line_tutorial"
    );
    expect(normalizeQuery("Class_Node3D")).toBe("class_node3d");
  });

  it("should remove .rst extension if present", () => {
    expect(normalizeQuery("command_line_tutorial.rst")).toBe(
      "command_line_tutorial"
    );
    expect(normalizeQuery("CLASS_NODE3D.RST")).toBe("class_node3d");
  });

  it("should handle query without extension", () => {
    expect(normalizeQuery("class_node3d")).toBe("class_node3d");
  });

  it("should throw error for empty query", () => {
    expect(() => normalizeQuery("")).toThrow(ERROR_MESSAGES.EMPTY_QUERY);
    expect(() => normalizeQuery("   ")).toThrow(ERROR_MESSAGES.EMPTY_QUERY);
  });

  it("should preserve query content after normalization", () => {
    expect(normalizeQuery("some/path/to/doc")).toBe("some/path/to/doc");
  });
});

describe("normalizeDocPath", () => {
  it("should normalize simple paths", () => {
    expect(normalizeDocPath("classes/class_node3d")).toBe(
      "classes/class_node3d"
    );
    expect(normalizeDocPath("command_line_tutorial")).toBe(
      "command_line_tutorial"
    );
  });

  it("should remove .rst extension", () => {
    expect(normalizeDocPath("classes/class_node3d.rst")).toBe(
      "classes/class_node3d"
    );
  });

  it("should convert backslashes to forward slashes", () => {
    expect(normalizeDocPath("classes\\class_node3d")).toBe(
      "classes/class_node3d"
    );
    expect(normalizeDocPath("path\\to\\doc.rst")).toBe("path/to/doc");
  });

  it("should remove leading and trailing slashes", () => {
    expect(normalizeDocPath("/classes/class_node3d/")).toBe(
      "classes/class_node3d"
    );
    expect(normalizeDocPath("///path/to/doc///")).toBe("path/to/doc");
  });

  it("should throw error for empty path", () => {
    expect(() => normalizeDocPath("")).toThrow(ERROR_MESSAGES.EMPTY_PATH);
    expect(() => normalizeDocPath("   ")).toThrow(ERROR_MESSAGES.EMPTY_PATH);
  });

  it("should throw error for path with only slashes", () => {
    expect(() => normalizeDocPath("///")).toThrow(
      ERROR_MESSAGES.EMPTY_DOCUMENT_NAME
    );
    expect(() => normalizeDocPath("/")).toThrow(
      ERROR_MESSAGES.EMPTY_DOCUMENT_NAME
    );
  });

  it("should throw error for invalid path segments", () => {
    expect(() => normalizeDocPath("path/./to/doc")).toThrow(
      ERROR_MESSAGES.INVALID_PATH_SEGMENTS
    );
    expect(() => normalizeDocPath("path/../to/doc")).toThrow(
      ERROR_MESSAGES.INVALID_PATH_SEGMENTS
    );
    expect(() => normalizeDocPath("path//to/doc")).toThrow(
      ERROR_MESSAGES.INVALID_PATH_SEGMENTS
    );
  });

  it("should handle complex valid paths", () => {
    expect(normalizeDocPath("  /classes/class_node3d.rst  ")).toBe(
      "classes/class_node3d"
    );
    expect(normalizeDocPath("\\\\tutorials\\\\basics\\\\intro.rst")).toBe(
      "tutorials/basics/intro"
    );
  });
});

describe("findPartialMatches", () => {
  it("should find exact matches", () => {
    const index = createMockDocIndex([
      ["class_node3d", ["classes/class_node3d"]],
      ["class_node2d", ["classes/class_node2d"]],
    ]);
    const results = findPartialMatches(index, "class_node3d");

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      name: "class_node3d",
      paths: ["classes/class_node3d"],
    });
  });

  it("should find partial matches", () => {
    const index = createMockDocIndex([
      ["class_node3d", ["classes/class_node3d"]],
      ["class_node2d", ["classes/class_node2d"]],
      ["class_node", ["classes/class_node"]],
      ["something_else", ["other/something_else"]],
    ]);
    const results = findPartialMatches(index, "node");

    expect(results).toHaveLength(3);
    expect(results.map((r) => r.name)).toEqual([
      "class_node",
      "class_node2d",
      "class_node3d",
    ]);
  });

  it("should return sorted results alphabetically", () => {
    const index = createMockDocIndex([
      ["zebra_doc", ["docs/zebra_doc"]],
      ["alpha_doc", ["docs/alpha_doc"]],
      ["beta_doc", ["docs/beta_doc"]],
    ]);
    const results = findPartialMatches(index, "doc");

    expect(results.map((r) => r.name)).toEqual([
      "alpha_doc",
      "beta_doc",
      "zebra_doc",
    ]);
  });

  it("should return empty array when no matches found", () => {
    const index = createMockDocIndex([
      ["class_node3d", ["classes/class_node3d"]],
      ["class_node2d", ["classes/class_node2d"]],
    ]);
    const results = findPartialMatches(index, "nonexistent");

    expect(results).toEqual([]);
  });

  it("should copy paths array to prevent mutation", () => {
    const originalPaths = ["classes/class_node3d", "v3/classes/class_node3d"];
    const index = createMockDocIndex([["class_node3d", originalPaths]]);
    const results = findPartialMatches(index, "node3d");

    expect(results[0].paths).toEqual(originalPaths);
    expect(results[0].paths).not.toBe(originalPaths);
    results[0].paths.push("new/path");
    expect(originalPaths).toHaveLength(2);
  });

  it("should handle index with multiple paths per name", () => {
    const index = createMockDocIndex([
      [
        "intro",
        [
          "tutorials/basics/intro",
          "tutorials/advanced/intro",
          "reference/intro",
        ],
      ],
    ]);
    const results = findPartialMatches(index, "intro");

    expect(results).toHaveLength(1);
    expect(results[0].paths).toHaveLength(3);
  });

  it("should handle empty index", () => {
    const index = createMockDocIndex([]);
    const results = findPartialMatches(index, "anything");

    expect(results).toEqual([]);
  });
});
