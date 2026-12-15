"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  jobCsvSchema,
  type JobCsvInput,
} from "@/lib/schemas/jobs/csv.schema";
import { useAppMutation } from "@/lib/query/use-app-mutation";
import { fetchJson } from "@/lib/http/fetch-json";
import { ApiError } from "@/lib/http/api-error";
import { ERROR_API } from "@/lib/http/errors";


export function useJobCsvForm<Result>(route: string, queryKey: string) {
  const form = useForm<JobCsvInput>({ resolver: zodResolver(jobCsvSchema) });
  const mutation = useAppMutation<Result, JobCsvInput>({
    mutationFn: ({ file }) => {
      const body = new FormData();
      body.append("file", file);
      return fetchJson(route, {
        method: "POST",
        body,
      });
    },
    invalidateKeys: [[queryKey]],
  });
  const submit = form.handleSubmit(async (values) => {
    form.clearErrors("root");
    mutation.reset();
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      form.setError("root.server", {
        type: "server",
        message: error instanceof ApiError ? error.message : ERROR_API.INTERNAL_SERVER_ERROR.message,
      });
    }
  });

  return {
    form,
    submit,
    result: mutation.data,
    resetResult: mutation.reset,
    busy: form.formState.isSubmitting,
    ready: form.formState.isReady,
  };
}
