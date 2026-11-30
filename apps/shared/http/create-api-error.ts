import {
  ApiError,
  type ApiErrorOptions,
} from "./api-error";
import type { ApiErrorDefinition } from "./errors/types";


export function createApiError<TDetails = unknown>(
  error: ApiErrorDefinition,
  options?: ApiErrorOptions<TDetails>
): ApiError<TDetails> {
  return new ApiError(error.status, error.code, error.message, options);
}
