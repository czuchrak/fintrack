import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/auth/AuthProvider";
import { buildNetWorth } from "@/domain/netWorth";
import { adminApi, netWorthApi, propertyApi, queryKeys, userApi } from "./endpoints";

export function useProfile() {
  const { status } = useAuth();
  return useQuery({ queryKey: queryKeys.profile, queryFn: userApi.get, enabled: status === "signedIn", staleTime: 60_000 });
}

export function useNetWorth() {
  return useQuery({ queryKey: queryKeys.netWorth, queryFn: netWorthApi.get, select: buildNetWorth, staleTime: 5 * 60_000 });
}

export function usePropertyList() {
  return useQuery({ queryKey: queryKeys.properties, queryFn: propertyApi.list, staleTime: 5 * 60_000 });
}

export function usePropertyDetails(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.property(id ?? ""),
    queryFn: () => propertyApi.details(id!),
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry: (count, error) => !(error && "status" in error && (error as { status: number }).status === 404) && count < 2,
  });
}

export const useAdminLogs = () => useQuery({ queryKey: queryKeys.admin.logs, queryFn: adminApi.logs });
export const useAdminUsers = () => useQuery({ queryKey: queryKeys.admin.users, queryFn: adminApi.users });
export const useAdminNotifications = () => useQuery({ queryKey: queryKeys.admin.notifications, queryFn: adminApi.notifications });
export const useAdminCategories = () => useQuery({ queryKey: queryKeys.admin.categories, queryFn: adminApi.categories });
export const useAdminRates = () => useQuery({ queryKey: queryKeys.admin.rates, queryFn: adminApi.rates });

/**
 * Wraps a write call: shows a success toast and refetches the affected queries.
 * Errors are reported globally by the MutationCache in App.tsx.
 */
export function useApiMutation<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  options: { invalidate?: QueryKey[]; success?: string | ((r: TResult, v: TVars) => string | undefined) } = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, vars) => {
      const message = typeof options.success === "function" ? options.success(result, vars) : options.success;
      if (message) toast.success(message);
      await Promise.all((options.invalidate ?? []).map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
}

