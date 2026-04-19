import { DOCS_BASE } from "../config.js";
import { FetchResult } from "../types/http.js";
const FETCH_TIMEOUT_MS = 10000;

async function fetchWithTimeout(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchDoc(path: string): Promise<FetchResult> {
  const url = `${DOCS_BASE}/${path}.rst`;

  try {
    const res = await fetchWithTimeout(url);
    const text = await res.text();

    if (res.ok) {
      return { success: true, value: { status: res.status, text } };
    }

    return {
      success: false,
      error: { status: res.status, statusText: res.statusText },
    };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === "AbortError";
    const message = isAbort
      ? `Request timed out after ${FETCH_TIMEOUT_MS}ms`
      : error instanceof Error
        ? error.message
        : String(error);

    return { success: false, error: { message } };
  }
}
