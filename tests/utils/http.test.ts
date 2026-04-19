import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchDoc } from "../../src/utils/http.js";
global.fetch = vi.fn() as any;
describe("fetchDoc", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should fetch document successfully", async () => {
    const mockText = "Document content";

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => mockText,
    } as Response);
    const result = await fetchDoc("classes/class_node3d");

    expect(global.fetch).toHaveBeenCalledWith(
      "https://raw.githubusercontent.com/godotengine/godot-docs/master/classes/class_node3d.rst",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(result).toEqual({
      success: true,
      value: { status: 200, text: mockText },
    });
  });

  it("should append .rst extension to path", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => "content",
    } as Response);

    await fetchDoc("tutorials/intro");

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining("/tutorials/intro.rst"),
      expect.any(Object)
    );
  });

  it("should handle 404 not found error", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 404,
      statusText: "Not Found",
      text: async () => "404 page",
    } as Response);
    const result = await fetchDoc("nonexistent/path");

    expect(result).toEqual({
      success: false,
      error: { status: 404, statusText: "Not Found" },
    });
  });

  it("should handle 500 server error", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      text: async () => "error",
    } as Response);
    const result = await fetchDoc("classes/test");

    expect(result).toEqual({
      success: false,
      error: { status: 500, statusText: "Internal Server Error" },
    });
  });

  it("should handle network timeout", async () => {
    vi.mocked(global.fetch).mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          const error = new Error("The operation was aborted");

          error.name = "AbortError";
          setTimeout(() => reject(error), 50);
        })
    );
    const result = await fetchDoc("classes/slow");

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error).toHaveProperty("message");
      expect(
        (
          result.error as {
            message: string;
          }
        ).message
      ).toContain("timed out after 10000ms");
    }
  });

  it("should handle network error", async () => {
    const networkError = new Error("Network connection failed");

    vi.mocked(global.fetch).mockRejectedValueOnce(networkError);
    const result = await fetchDoc("classes/test");

    expect(result).toEqual({
      success: false,
      error: { message: "Network connection failed" },
    });
  });

  it("should handle non-Error exceptions", async () => {
    vi.mocked(global.fetch).mockRejectedValueOnce("String error");
    const result = await fetchDoc("classes/test");

    expect(result).toEqual({
      success: false,
      error: { message: "String error" },
    });
  });

  it("should handle AbortError correctly", async () => {
    const abortError = new Error("Aborted");

    abortError.name = "AbortError";
    vi.mocked(global.fetch).mockRejectedValueOnce(abortError);
    const result = await fetchDoc("classes/test");

    expect(result.success).toBe(false);

    if (!result.success && "message" in result.error) {
      expect(result.error.message).toContain("timed out");
    }
  });

  it("should clear timeout after successful fetch", async () => {
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => "content",
    } as Response);
    await fetchDoc("classes/test");

    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  it("should clear timeout after failed fetch", async () => {
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

    vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Failed"));
    await fetchDoc("classes/test");

    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });
});
