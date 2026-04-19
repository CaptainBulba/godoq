import { z } from "zod";
import { ERROR_CODES, ERROR_MESSAGES } from "../config.js";
import { normalizeDocPath } from "../utils/doc-lookup.js";
import { errJson, okText } from "../utils/tool-response.js";
import { fetchDoc } from "../utils/http.js";
import { getIndex } from "../doc-index.js";
import { ToolResult } from "../types/tool.js";
import { FetchFailure } from "../types/http.js";
import { GetDocInput } from "../types/docs.js";
export const getDocTool = {
  name: "get_doc",
  description:
    "Fetch Godot documentation page in RST format. Accepts a full path (e.g. 'classes/class_node3d') or just a filename (e.g. 'command_line_tutorial'). If the full path 404s, resolves the filename from the tree index automatically.",
  schema: {
    path: z
      .string()
      .trim()
      .min(1)
      .describe(
        "Doc path or filename without .rst extension, e.g. 'classes/class_node3d' or 'command_line_tutorial'"
      ),
  },
  handler: async ({ path }: GetDocInput): Promise<ToolResult> => {
    let normalizedPath: string;

    try {
      normalizedPath = normalizeDocPath(path);
    } catch (error) {
      return errJson({
        code: ERROR_CODES.INVALID_PATH,
        message: error instanceof Error ? error.message : String(error),
        context: { input: path },
      });
    }

    const directResult = await fetchDoc(normalizedPath);

    if (directResult.success) {
      return okText(directResult.value.text);
    }

    const directFailureResult = handleDirectFetchFailure(
      normalizedPath,
      directResult.error
    );

    if (directFailureResult) {
      return directFailureResult;
    }

    return resolveByFilenameFallback(normalizedPath);
  },
};

function isNetworkError(error: FetchFailure["error"]): error is {
  message: string;
} {
  return "message" in error;
}

function handleDirectFetchFailure(
  path: string,
  error: FetchFailure["error"]
): ToolResult | null {
  if (isNetworkError(error)) {
    return errJson({
      code: ERROR_CODES.NETWORK_ERROR,
      message: error.message,
      context: { path },
    });
  }

  if (error.status !== 404) {
    return errJson({
      code: ERROR_CODES.UPSTREAM_HTTP_ERROR,
      message: `Failed to fetch documentation page for '${path}'.`,
      status: error.status,
      context: { path, statusText: error.statusText },
    });
  }

  return null;
}

async function resolveByFilenameFallback(path: string): Promise<ToolResult> {
  const filename = path.split("/").pop();

  if (!filename) {
    return errJson({
      code: ERROR_CODES.INVALID_PATH,
      message: ERROR_MESSAGES.PATH_MUST_INCLUDE_FILENAME,
      context: { path },
    });
  }

  let index;

  try {
    index = await getIndex();
  } catch (indexError) {
    return errJson({
      code: ERROR_CODES.INDEX_LOOKUP_FAILED,
      message:
        indexError instanceof Error ? indexError.message : String(indexError),
      context: { path, filename },
    });
  }

  const matches = [...(index.get(filename) ?? [])].sort();

  if (matches.length === 0) {
    return errJson({
      code: ERROR_CODES.NOT_FOUND,
      message: `Path '${path}' not found and filename '${filename}' has no matches in the index.`,
      context: { path, filename },
    });
  }

  if (matches.length > 1) {
    return errJson({
      code: ERROR_CODES.AMBIGUOUS_PATH,
      message: `Filename '${filename}' maps to multiple documentation paths. Use a full path.`,
      context: { path, filename, candidates: matches },
    });
  }

  const resolvedPath = matches[0];
  const fallbackResult = await fetchDoc(resolvedPath);

  if (fallbackResult.success) {
    return okText(fallbackResult.value.text);
  }

  const fallbackError = fallbackResult.error;

  if (isNetworkError(fallbackError)) {
    return errJson({
      code: ERROR_CODES.NETWORK_ERROR,
      message: fallbackError.message,
      context: { path, resolvedPath },
    });
  }

  return errJson({
    code: ERROR_CODES.UPSTREAM_HTTP_ERROR,
    message: `Resolved path '${resolvedPath}' could not be fetched.`,
    status: fallbackError.status,
    context: { path, resolvedPath, statusText: fallbackError.statusText },
  });
}
