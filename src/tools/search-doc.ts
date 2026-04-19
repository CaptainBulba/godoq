import { z } from "zod";
import { getIndex } from "../doc-index.js";
import { findPartialMatches, normalizeQuery } from "../utils/doc-lookup.js";
import { errText, okText } from "../utils/tool-response.js";
export const searchDocTool = {
  name: "search_doc",
  description:
    "Search for documentation files by name across the entire docs tree. Returns matching paths — use this when you don't know the exact path, e.g. searching for 'command_line_tutorial' across versions.",
  schema: {
    query: z
      .string()
      .trim()
      .min(1)
      .describe(
        "Filename to search for (without .rst), e.g. 'command_line_tutorial', 'class_node3d'"
      ),
  },
  handler: async ({ query }: { query: string }) => {
    let normalizedQuery: string;

    try {
      normalizedQuery = normalizeQuery(query);
    } catch (error) {
      return errText(
        `Error: ${error instanceof Error ? error.message : String(error)}`
      );
    }

    try {
      const index = await getIndex();
      const matches = [...(index.get(normalizedQuery) ?? [])].sort();

      if (matches.length === 0) {
        const partialMatches = findPartialMatches(index, normalizedQuery);

        if (partialMatches.length === 0) {
          return okText(`No matches found for '${normalizedQuery}'.`);
        }

        return okText(JSON.stringify(partialMatches, null, 2));
      }

      return okText(
        JSON.stringify({ name: normalizedQuery, paths: matches }, null, 2)
      );
    } catch (error) {
      return errText(
        `Error: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  },
};
