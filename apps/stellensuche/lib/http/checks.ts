import { createApiChecks } from "@projekt/shared/http/checks";
import { errorResponse } from "./error-response";
import { ERROR_API } from "./errors";


export const {
  checkApiRequest,
  checkApiQuery,
  checkApiParams,
} = createApiChecks({
  errorResponse,
  errors: ERROR_API,
});
