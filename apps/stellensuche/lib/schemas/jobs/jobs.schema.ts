import { JobStatus } from "@prisma/client";
import { z } from "zod";
import { jobSearchUrlSchema } from "./search.mjs";
import { ERROR_JOBS } from "@/lib/http/errors/jobs";


export const JOBS_PAGE_SIZE = 100;

const groupStatusSchema = z.object({
  active: z.boolean({ error: ERROR_JOBS.INVALID_SEARCH_STATUS.message }),
}).strict();

export const jobStatusSchema = z.enum(JobStatus, { error: ERROR_JOBS.INVALID_STATUS.message });

export const jobPeriodSchema = z.enum([
  "1",
  "3",
  "7",
  "14",
  "30",
], { error: ERROR_JOBS.INVALID_PERIOD.message });

export const jobGroupSchema = z.object({
  title: z.string({ error: ERROR_JOBS.INVALID_TITLE.message })
    .trim().min(1, ERROR_JOBS.INVALID_TITLE.message).max(200, ERROR_JOBS.INVALID_TITLE.message),
  template: z.string({ error: ERROR_JOBS.INVALID_SEARCH_URL.message })
    .max(4096, ERROR_JOBS.INVALID_SEARCH_URL.message)
    .transform((value, context) => {
      if (value === "") return "";

      const result = jobSearchUrlSchema.safeParse(value);
      if (result.success) return result.data;

      context.addIssue({
        code: "custom",
        message: ERROR_JOBS.INVALID_SEARCH_URL.message,
      });
      return z.NEVER;
    }),
}).strict();

export const groupToggleSchema = groupStatusSchema.extend({
  id: z.number().int().positive(),
});

export type GroupInput = z.input<typeof jobGroupSchema>;
export const groupSettingsSchema = z.union([
  groupToggleSchema,
  z.object({
    id: groupToggleSchema.shape.id,
    archived: z.boolean({ error: ERROR_JOBS.INVALID_SEARCH_STATUS.message }),
  }).strict(),
  z.object({ newestFirst: z.boolean() }).strict(),
  z.object({ includeSemantic: z.boolean() }).strict(),
]);
export type GroupToggle = z.output<typeof groupSettingsSchema>;

const groupFilter = z.string().regex(/^[1-9]\d{0,9}$/, ERROR_JOBS.INVALID_SEARCH_ID.message)
  .refine(value => Number(value) <= 2147483647, ERROR_JOBS.INVALID_SEARCH_ID.message).optional();

export const jobSectionSchema = z.enum([
  "main",
  "regional",
  "semantic",
  "unknown",
], { error: ERROR_JOBS.INVALID_SECTION.message });

export const jobsQuerySchema = z.object({
  section: jobSectionSchema.optional(),
  scope: groupFilter,
  term: groupFilter,
  sort: z.enum([
    "newest",
    "oldest",
  ], { error: ERROR_JOBS.INVALID_SORT.message }).optional(),
  days: jobPeriodSchema.optional(),
  status: jobStatusSchema.optional(),
  page: z.string({ error: ERROR_JOBS.INVALID_PAGE.message }).regex(/^[1-9]\d*$/, ERROR_JOBS.INVALID_PAGE.message)
    .default("1")
    .transform(Number)
    .pipe(z.number().int().max(1_000_000, ERROR_JOBS.INVALID_PAGE.message)),
});

export const combinationResultsQuerySchema = jobsQuerySchema.pick({ page: true }).strict();

export const deleteAllJobsSchema = z.object({
  confirmDeleteAll: z.literal(true),
}).strict();

export const updateJobStatusSchema = z.object({
  status: jobStatusSchema,
  id: z.number({ error: ERROR_JOBS.INVALID_ID.message })
    .int(ERROR_JOBS.INVALID_ID.message)
    .min(1, ERROR_JOBS.INVALID_ID.message)
    .max(2_147_483_647, ERROR_JOBS.INVALID_ID.message),
});

export const applyPageSchema = z.object({
  ids: z.array(updateJobStatusSchema.shape.id)
    .min(1, ERROR_JOBS.INVALID_SELECTION.message)
    .max(JOBS_PAGE_SIZE, ERROR_JOBS.INVALID_SELECTION.message),
}).strict();

export type ApplyPageInput = z.infer<typeof applyPageSchema>;
export type UpdateJobStatusInput = z.infer<typeof updateJobStatusSchema>;
export type JobsQuery = z.output<typeof jobsQuerySchema>;


export const jobScheduleSchema = z.object({
  scheduleTime: z.string({ error: ERROR_JOBS.INVALID_SCHEDULE.message })
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, ERROR_JOBS.INVALID_SCHEDULE.message).nullable(),
}).strict();

export type JobScheduleValues = z.infer<typeof jobScheduleSchema>;
