export const branch = process.env.GODOT_DOCS_BRANCH || "master";

export const DOCS_BASE = `https://raw.githubusercontent.com/godotengine/godot-docs/${branch}`;

export const API_BASE = `https://api.github.com/repos/godotengine/godot-docs`;

export const ERROR_MESSAGES = {
  EMPTY_PATH: "Path must not be empty.",
  EMPTY_DOCUMENT_NAME: "Path must contain a document name.",
  INVALID_PATH_SEGMENTS: "Path contains invalid segments.",
  EMPTY_QUERY: "Query must not be empty.",
  PATH_MUST_INCLUDE_FILENAME: "Path must include a filename.",
} as const;

export const ERROR_CODES = {
  INVALID_PATH: "INVALID_PATH",
  NETWORK_ERROR: "NETWORK_ERROR",
  NOT_FOUND: "NOT_FOUND",
  AMBIGUOUS_PATH: "AMBIGUOUS_PATH",
  UPSTREAM_HTTP_ERROR: "UPSTREAM_HTTP_ERROR",
  INDEX_LOOKUP_FAILED: "INDEX_LOOKUP_FAILED",
} as const;
