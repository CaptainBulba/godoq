import { ErrorPayload } from "./errors.js";

export type TextContent = {
  type: "text";
  text: string;
};

export type ToolSuccess = {
  content: TextContent[];
};

export type ToolError = {
  content: TextContent[];
  isError: true;
};

export type ToolResult = ToolSuccess | ToolError;

export type { ErrorPayload };
