import { DocIndex } from "../src/types/docs.js";
import { FetchResult } from "../src/types/http.js";
export function createMockDocIndex(entries: [string, string[]][]): DocIndex {
  return new Map(entries);
}

export function createFetchSuccess(text: string, status = 200): FetchResult {
  return {
    success: true,
    value: { status, text },
  };
}

export function createFetchHttpError(
  status: number,
  statusText: string
): FetchResult {
  return {
    success: false,
    error: { status, statusText },
  };
}

export function createFetchNetworkError(message: string): FetchResult {
  return {
    success: false,
    error: { message },
  };
}
