#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getDocTool } from "./tools/get-doc.js";
import { searchDocTool } from "./tools/search-doc.js";
const { name, version } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf-8")
) as {
  name: string;
  version: string;
};
const server = new McpServer({ name, version });

server.registerTool(
  getDocTool.name,
  { description: getDocTool.description, inputSchema: getDocTool.schema },
  getDocTool.handler
);

server.registerTool(
  searchDocTool.name,
  { description: searchDocTool.description, inputSchema: searchDocTool.schema },
  searchDocTool.handler
);

async function main() {
  const transport = new StdioServerTransport();

  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
