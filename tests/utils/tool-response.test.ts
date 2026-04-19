import { describe, it, expect } from "vitest";
import { okText, errJson, errText } from "../../src/utils/tool-response.js";
import { ERROR_CODES } from "../../src/config.js";
describe("okText", () => {
  it("should create success response with text content", () => {
    const result = okText("Hello, World!");

    expect(result).toEqual({
      content: [{ type: "text", text: "Hello, World!" }],
    });
  });

  it("should handle empty text", () => {
    const result = okText("");

    expect(result).toEqual({
      content: [{ type: "text", text: "" }],
    });
  });

  it("should handle multiline text", () => {
    const text = "Line 1\nLine 2\nLine 3";
    const result = okText(text);

    expect(result.content[0].text).toBe(text);
  });

  it("should not have isError property", () => {
    const result = okText("test");

    expect("isError" in result).toBe(false);
  });
});

describe("errJson", () => {
  it("should create error response with JSON payload", () => {
    const payload = {
      code: ERROR_CODES.NOT_FOUND,
      message: "Document not found",
    };
    const result = errJson(payload);

    expect(result.isError).toBe(true);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    const parsed = JSON.parse(result.content[0].text);

    expect(parsed).toEqual(payload);
  });

  it("should include status in payload", () => {
    const payload = {
      code: ERROR_CODES.UPSTREAM_HTTP_ERROR,
      message: "Failed to fetch",
      status: 500,
    };
    const result = errJson(payload);
    const parsed = JSON.parse(result.content[0].text);

    expect(parsed.status).toBe(500);
  });

  it("should include context in payload", () => {
    const payload = {
      code: ERROR_CODES.AMBIGUOUS_PATH,
      message: "Multiple matches found",
      context: {
        path: "intro",
        candidates: ["v3/intro", "v4/intro"],
      },
    };
    const result = errJson(payload);
    const parsed = JSON.parse(result.content[0].text);

    expect(parsed.context).toEqual({
      path: "intro",
      candidates: ["v3/intro", "v4/intro"],
    });
  });

  it("should format JSON with proper indentation", () => {
    const payload = {
      code: ERROR_CODES.INVALID_PATH,
      message: "Invalid path",
    };
    const result = errJson(payload);
    const text = result.content[0].text;

    expect(text).toContain("\n");
    expect(() => JSON.parse(text)).not.toThrow();
  });

  it("should handle complex context objects", () => {
    const payload = {
      code: ERROR_CODES.INDEX_LOOKUP_FAILED,
      message: "Index lookup failed",
      context: {
        nested: {
          deeply: {
            value: 123,
          },
        },
        array: [1, 2, 3],
      },
    };
    const result = errJson(payload);
    const parsed = JSON.parse(result.content[0].text);

    expect(parsed.context).toEqual(payload.context);
  });
});

describe("errText", () => {
  it("should create error response with plain text message", () => {
    const result = errText("Something went wrong");

    expect(result).toEqual({
      content: [{ type: "text", text: "Something went wrong" }],
      isError: true,
    });
  });

  it("should handle empty message", () => {
    const result = errText("");

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe("");
  });

  it("should handle multiline error messages", () => {
    const message = "Error: Failed\nReason: Network timeout\nRetry later";
    const result = errText(message);

    expect(result.content[0].text).toBe(message);
  });

  it("should preserve exact message text", () => {
    const message = "Error:   Multiple   spaces   preserved";
    const result = errText(message);

    expect(result.content[0].text).toBe(message);
  });
});
