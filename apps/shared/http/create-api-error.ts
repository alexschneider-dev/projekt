import {
  ApiError,
  type ApiErrorOptions,
} from "./api-error.js";
import type { ApiErrorDefinition } from "./errors/types.js";


export function createApiError<TDetails = unknown>(
  error: ApiErrorDefinition,
  options?: ApiErrorOptions<TDetails>
): ApiError<TDetails> {
  return new ApiError(error.status, error.code, error.message, options);
}
