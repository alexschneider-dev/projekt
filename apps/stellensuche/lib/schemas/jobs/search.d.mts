import type { z } from "zod";


export const jobSearchUrlSchema: z.ZodType<string, string>;
export function combineSearchUrl(template: string, term: string, newestFirst?: boolean): string;
