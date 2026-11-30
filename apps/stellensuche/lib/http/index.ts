import { createApiHandler } from "@projekt/shared/http/responses";
import { errorResponse } from "./error-response";


export { successResponse } from "@projekt/shared/http/responses";

export const apiHandler = createApiHandler(errorResponse);
