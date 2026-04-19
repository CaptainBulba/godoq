import { ErrorPayload, ToolError, ToolSuccess } from "../types/tool.js";
export function okText(text: string): ToolSuccess {
  return {
    content: [{ type: "text", text }],
  };
}

export function errJson<TCode extends string>(
  payload: ErrorPayload<TCode>
): ToolError {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    isError: true,
  };
}

export function errText(message: string): ToolError {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}
