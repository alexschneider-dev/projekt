"use client";

import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { ApiError } from "../http/api-error.js";


export type SuccessResponseType = {
  success: true;
};

export type PostAppMutationFn<TData = unknown, TDetails = unknown> = {
  onSuccess?: (data: TData) => void;
  onError?: (error: ApiError<TDetails>) => void;
  showErrorNotification?: boolean;
  showSuccessNotification?: boolean;
};

export function useAppMutation<TData, TVariables, TDetails = unknown>({
  mutationFn,
  invalidateKeys,
  fn,
  notifications,
}: {
  mutationFn: (variables: TVariables) => Promise<TData>;
  invalidateKeys?: QueryKey[] | ((variables: TVariables) => QueryKey[]);
  fn?: PostAppMutationFn<TData, TDetails>;
  notifications?: {
    error: (message: string) => void;
    success: () => void;
  };
}) {
  const qc = useQueryClient();
  const showErrorNotification = fn?.showErrorNotification ?? true;
  const showSuccessNotification = fn?.showSuccessNotification ?? false;

  return useMutation({
    mutationFn,
    onSuccess: async (data, variables) => {
      const keys = typeof invalidateKeys === "function" ? invalidateKeys(variables) : invalidateKeys;
      if (keys) {
        await Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
      }

      fn?.onSuccess?.(data);
      if (showSuccessNotification) notifications?.success();
    },
    onError: (error) => {
      if (showErrorNotification && error instanceof Error) {
        notifications?.error(error.message);
      }
      if (error instanceof ApiError) fn?.onError?.(error);
    },
  });
}
