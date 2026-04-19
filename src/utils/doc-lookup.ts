import { ERROR_MESSAGES } from "../config.js";
import { DocIndex, NamedPaths } from "../types/docs.js";
export function normalizeQuery(rawQuery: string): string {
  const query = rawQuery.trim().toLowerCase();

  if (!query) {
    throw new Error(ERROR_MESSAGES.EMPTY_QUERY);
  }

  return query.endsWith(".rst") ? query.slice(0, -4) : query;
}

export function normalizeDocPath(rawPath: string): string {
  const trimmed = rawPath.trim();

  if (!trimmed) {
    throw new Error(ERROR_MESSAGES.EMPTY_PATH);
  }

  const unified = trimmed.replace(/\\+/g, "/");
  const strippedExt = unified.endsWith(".rst") ? unified.slice(0, -4) : unified;
  const normalized = strippedExt.replace(/^\/+|\/+$/g, "");

  if (!normalized) {
    throw new Error(ERROR_MESSAGES.EMPTY_DOCUMENT_NAME);
  }
  const segments = normalized.split("/");

  if (
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error(ERROR_MESSAGES.INVALID_PATH_SEGMENTS);
  }

  return normalized;
}

export function findPartialMatches(
  index: DocIndex,
  query: string
): NamedPaths[] {
  const results: NamedPaths[] = [];

  for (const [name, paths] of index) {
    if (name.includes(query)) {
      results.push({ name, paths: [...paths] });
    }
  }

  return results.sort((a, b) => a.name.localeCompare(b.name));
}
