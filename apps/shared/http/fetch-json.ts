import { ApiError } from "./api-error.js";
import { createApiError } from "./create-api-error.js";
import { HTTP_STATUS } from "./status.js";
import type { ApiErrorDefinition } from "./errors/types.js";


export type FetchJsonOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

export function createFetchJson(
  withBasePath: (path: string) => string,
  ERROR_API: Record<"NETWORK_ERROR" | "INTERNAL_SERVER_ERROR" | "INVALID_RESPONSE", ApiErrorDefinition>,
) {
  async function fetchJson<T>(input: RequestInfo | URL, options: FetchJsonOptions = {}): Promise<T> {
    const isFormData = options.body instanceof FormData;
    const body = options.body === undefined
      ? undefined
      : isFormData ? options.body as FormData : JSON.stringify(options.body);
    let response: Response;

    try {
      response = await fetch(typeof input === "string" && input.startsWith("/") ? withBasePath(input) : input, {
        method: options.method ?? "GET",
        ...(body === undefined ? {} : { body }),
        ...(isFormData || body === undefined ? {} : { headers: { "Content-Type": "application/json" } }),
        ...(options.signal ? { signal: options.signal } : {}),
      });
    } catch (error) {
      if (options.signal?.aborted || (error instanceof Error && error.name === "AbortError")) throw error;

      throw createApiError(ERROR_API.NETWORK_ERROR, { cause: error });
    }

    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      const data = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};

      throw new ApiError(
        response.status,
        typeof data.code === "string" ? data.code : ERROR_API.INTERNAL_SERVER_ERROR.code,
        typeof data.error === "string" ? data.error : ERROR_API.INTERNAL_SERVER_ERROR.message,
        { publicDetails: data.details }
      );
    }

    if (response.status === HTTP_STATUS.NO_CONTENT || response.status === HTTP_STATUS.RESET_CONTENT) return undefined as T;

    try {
      return await response.json() as T;
    } catch (cause) {
      throw createApiError(ERROR_API.INVALID_RESPONSE, { cause });
    }
  }

  return fetchJson;
}
