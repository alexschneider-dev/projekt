"use client";

import { useAppMutation as useSharedAppMutation } from "@projekt/shared/query/use-app-mutation";
import {
  useErrorNotification,
  useSuccessNotification,
} from "@/hooks/common/use-error-notification";


export type {
  PostAppMutationFn,
  SuccessResponseType,
} from "@projekt/shared/query/use-app-mutation";

export function useAppMutation<TData, TVariables, TDetails = unknown>(
  options: Omit<Parameters<typeof useSharedAppMutation<TData, TVariables, TDetails>>[0], "notifications">,
) {
  const error = useErrorNotification();
  const success = useSuccessNotification();

  return useSharedAppMutation<TData, TVariables, TDetails>({
    ...options,
    notifications: {
      error,
      success,
    },
  });
}
