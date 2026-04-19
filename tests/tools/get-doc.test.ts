import { describe, it, expect, vi, beforeEach } from "vitest";
import { ERROR_CODES } from "../../src/config.js";
import {
  createFetchSuccess,
  createFetchHttpError,
  createFetchNetworkError,
  createMockDocIndex,
} from "../setup.js";
const mockFetchDoc = vi.fn();
const mockGetIndex = vi.fn();

vi.mock("../../src/utils/http.js", () => ({
  fetchDoc: mockFetchDoc,
}));
vi.mock("../../src/doc-index.js", () => ({
  getIndex: mockGetIndex,
}));
const { getDocTool } = await import("../../src/tools/get-doc.js");

describe("getDocTool", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("metadata", () => {
    it("should have correct name", () => {
      expect(getDocTool.name).toBe("get_doc");
    });

    it("should have description", () => {
      expect(getDocTool.description).toBeDefined();
      expect(typeof getDocTool.description).toBe("string");
    });

    it("should have schema defined", () => {
      expect(getDocTool.schema).toBeDefined();
      expect(getDocTool.schema.path).toBeDefined();
    });
  });

  describe("handler - direct fetch success", () => {
    it("should return document on successful direct fetch", async () => {
      const docContent = "# Node3D Documentation\n\nContent here...";

      mockFetchDoc.mockResolvedValueOnce(createFetchSuccess(docContent));
      const result = await getDocTool.handler({ path: "classes/class_node3d" });

      expect(mockFetchDoc).toHaveBeenCalledWith("classes/class_node3d");
      expect(result).toEqual({
        content: [{ type: "text", text: docContent }],
      });
    });

    it("should normalize path before fetching", async () => {
      mockFetchDoc.mockResolvedValueOnce(createFetchSuccess("content"));
      await getDocTool.handler({ path: "  /classes/class_node3d.rst  " });
      expect(mockFetchDoc).toHaveBeenCalledWith("classes/class_node3d");
    });
  });

  describe("handler - path validation", () => {
    it("should return error for empty path", async () => {
      const result = await getDocTool.handler({ path: "" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.INVALID_PATH);
    });

    it("should return error for path with invalid segments", async () => {
      const result = await getDocTool.handler({
        path: "classes/../etc/passwd",
      });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.INVALID_PATH);
    });

    it("should return error for whitespace-only path", async () => {
      const result = await getDocTool.handler({ path: "   " });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.INVALID_PATH);
    });
  });

  describe("handler - network errors", () => {
    it("should return network error on direct fetch failure", async () => {
      mockFetchDoc.mockResolvedValueOnce(
        createFetchNetworkError("Connection timeout")
      );
      const result = await getDocTool.handler({ path: "classes/class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.NETWORK_ERROR);
      expect(errorData.message).toBe("Connection timeout");
    });
  });

  describe("handler - HTTP errors (non-404)", () => {
    it("should return upstream error for 500", async () => {
      mockFetchDoc.mockResolvedValueOnce(
        createFetchHttpError(500, "Internal Server Error")
      );
      const result = await getDocTool.handler({ path: "classes/class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.UPSTREAM_HTTP_ERROR);
      expect(errorData.status).toBe(500);
    });

    it("should return upstream error for 403", async () => {
      mockFetchDoc.mockResolvedValueOnce(
        createFetchHttpError(403, "Forbidden")
      );
      const result = await getDocTool.handler({ path: "classes/class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.UPSTREAM_HTTP_ERROR);
      expect(errorData.status).toBe(403);
    });
  });

  describe("handler - 404 fallback to filename resolution", () => {
    it("should resolve filename when direct path 404s", async () => {
      const docContent = "Resolved content";
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockFetchDoc
        .mockResolvedValueOnce(createFetchHttpError(404, "Not Found"))
        .mockResolvedValueOnce(createFetchSuccess(docContent));
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "class_node3d" });

      expect(mockFetchDoc).toHaveBeenCalledTimes(2);
      expect(mockFetchDoc).toHaveBeenNthCalledWith(1, "class_node3d");
      expect(mockFetchDoc).toHaveBeenNthCalledWith(2, "classes/class_node3d");
      expect(result).toEqual({
        content: [{ type: "text", text: docContent }],
      });
    });

    it("should return error when filename not found in index", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockFetchDoc.mockResolvedValueOnce(
        createFetchHttpError(404, "Not Found")
      );
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "nonexistent" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.NOT_FOUND);
      expect(errorData.context.filename).toBe("nonexistent");
    });

    it("should return error when filename is ambiguous", async () => {
      const index = createMockDocIndex([
        ["intro", ["tutorials/intro", "reference/intro", "v3/intro"]],
      ]);

      mockFetchDoc.mockResolvedValueOnce(
        createFetchHttpError(404, "Not Found")
      );
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "intro" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.AMBIGUOUS_PATH);
      expect(errorData.context.candidates).toHaveLength(3);
      expect(errorData.context.candidates).toContain("tutorials/intro");
      expect(errorData.context.candidates).toContain("reference/intro");
      expect(errorData.context.candidates).toContain("v3/intro");
    });

    it("should extract filename from path for lookup", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockFetchDoc
        .mockResolvedValueOnce(createFetchHttpError(404, "Not Found"))
        .mockResolvedValueOnce(createFetchSuccess("content"));
      mockGetIndex.mockResolvedValueOnce(index);
      await getDocTool.handler({ path: "wrong/path/class_node3d" });
      expect(mockGetIndex).toHaveBeenCalled();
      expect(mockFetchDoc).toHaveBeenNthCalledWith(2, "classes/class_node3d");
    });

    it("should handle index lookup failure", async () => {
      mockFetchDoc.mockResolvedValueOnce(
        createFetchHttpError(404, "Not Found")
      );
      mockGetIndex.mockRejectedValueOnce(new Error("Index fetch failed"));
      const result = await getDocTool.handler({ path: "class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.INDEX_LOOKUP_FAILED);
      expect(errorData.message).toBe("Index fetch failed");
    });

    it("should handle network error during fallback fetch", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockFetchDoc
        .mockResolvedValueOnce(createFetchHttpError(404, "Not Found"))
        .mockResolvedValueOnce(createFetchNetworkError("Connection lost"));
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.NETWORK_ERROR);
      expect(errorData.message).toBe("Connection lost");
    });

    it("should handle HTTP error during fallback fetch", async () => {
      const index = createMockDocIndex([
        ["class_node3d", ["classes/class_node3d"]],
      ]);

      mockFetchDoc
        .mockResolvedValueOnce(createFetchHttpError(404, "Not Found"))
        .mockResolvedValueOnce(createFetchHttpError(500, "Server Error"));
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "class_node3d" });

      expect(result).toMatchObject({
        isError: true,
      });
      const errorData = JSON.parse(result.content[0].text);

      expect(errorData.code).toBe(ERROR_CODES.UPSTREAM_HTTP_ERROR);
      expect(errorData.status).toBe(500);
    });
  });

  describe("handler - edge cases", () => {
    it("should handle path with only filename (no slashes)", async () => {
      mockFetchDoc.mockResolvedValueOnce(createFetchSuccess("content"));
      const result = await getDocTool.handler({ path: "intro" });

      expect(mockFetchDoc).toHaveBeenCalledWith("intro");
      expect(result).toMatchObject({
        content: [{ type: "text", text: "content" }],
      });
    });

    it("should handle path ending with slash before 404", async () => {
      const index = createMockDocIndex([["intro", ["tutorials/intro"]]]);

      mockFetchDoc
        .mockResolvedValueOnce(createFetchHttpError(404, "Not Found"))
        .mockResolvedValueOnce(createFetchSuccess("content"));
      mockGetIndex.mockResolvedValueOnce(index);
      const result = await getDocTool.handler({ path: "tutorials/intro/" });

      expect(mockFetchDoc).toHaveBeenNthCalledWith(1, "tutorials/intro");
    });
  });
});
