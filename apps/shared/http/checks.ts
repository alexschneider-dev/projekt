import { z } from "zod";
import { createApiError } from "./create-api-error.js";
import type { ApiErrorDefinition } from "./errors/types.js";


type ValidationContext = {
  source: "body" | "query" | "params";
  issues?: readonly z.core.$ZodIssue[];
};

type Dependencies = {
  errorResponse: (error: unknown, validation?: ValidationContext) => Response;
  errors: Record<"INVALID_PARAMS" | "INVALID_QUERY" | "INVALID_BODY" | "INVALID_CONTENT_TYPE" | "INVALID_JSON" | "INVALID_FORM_DATA", ApiErrorDefinition>;
};

export type ParseResult<T> =
  | {
    ok: true;
    data: T
  }
  | {
    ok: false;
    response: Response
  };


export function createApiChecks({
  errorResponse,
  errors: ERROR_API,
}: Dependencies) {
  async function checkApiRequest<TSchema extends z.ZodType>(
    req: Request,
    schema: TSchema,
    isFormData = false
  ): Promise<ParseResult<z.output<TSchema>>> {
    const contentType = req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();

    if (contentType !== (isFormData ? "multipart/form-data" : "application/json")) {
      return {
        ok: false,
        response: errorResponse(createApiError(ERROR_API.INVALID_CONTENT_TYPE), { source: "body" })
      };
    }

    let data: unknown;

    try {
      data = isFormData ? Object.fromEntries((await req.formData()).entries()) : await req.json();
    } catch {
      return {
        ok: false,
        response: errorResponse(
          createApiError(isFormData ? ERROR_API.INVALID_FORM_DATA : ERROR_API.INVALID_JSON),
          { source: "body" }
        )
      };
    }

    const parsed = await schema.safeParseAsync(data);

    if (!parsed.success) {
      return {
        ok: false,
        response: errorResponse(createApiError(ERROR_API.INVALID_BODY), {
          source: "body",
          issues: parsed.error.issues,
        })
      };
    }

    return {
      ok: true,
      data: parsed.data
    };
  }

  async function checkApiParams<TSchema extends z.ZodType>(
    params: unknown,
    schema: TSchema
  ): Promise<ParseResult<z.output<TSchema>>> {
    const parsed = await schema.safeParseAsync(params);

    if (!parsed.success) {
      return {
        ok: false,
        response: errorResponse(createApiError(ERROR_API.INVALID_PARAMS), {
          source: "params",
          issues: parsed.error.issues,
        })
      };
    }

    return {
      ok: true,
      data: parsed.data
    };
  }

  async function checkApiQuery<TSchema extends z.ZodType>(
    req: Request,
    schema: TSchema
  ): Promise<ParseResult<z.output<TSchema>>> {
    const parsed = await schema.safeParseAsync(Object.fromEntries(new URL(req.url).searchParams.entries()));

    if (!parsed.success) {
      return {
        ok: false,
        response: errorResponse(createApiError(ERROR_API.INVALID_QUERY), {
          source: "query",
          issues: parsed.error.issues,
        })
      };
    }

    return {
      ok: true,
      data: parsed.data
    };
  }

  return {
    checkApiRequest,
    checkApiParams,
    checkApiQuery,
  };
}
