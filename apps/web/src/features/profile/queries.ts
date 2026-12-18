import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";

import { IndexApiError, indexErrorMessage, localRequest } from "@/features/jobs/api";

import {
  profileChangeSchema,
  profileSchema,
  repositoryList,
  type Profile,
  type ProfileChange,
} from "./schemas";

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  queryFn: ({ signal }) => localRequest(profileSchema, "/api/profile", { signal }),
});

export const repositoriesQuery = queryOptions({
  queryKey: ["profile", "repositories"],
  queryFn: ({ signal }) =>
    localRequest(repositoryList, "/api/profile?view=repositories", { signal }),
  staleTime: 0,
  retry: false,
});

export function useProfileChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: ProfileChange) => {
      const parsed = profileChangeSchema.safeParse(change);
      if (!parsed.success)
        throw new Error(parsed.error.issues[0]?.message ?? "Check your entry and try again.");
      try {
        return await localRequest(profileSchema, "/api/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        });
      } catch (error) {
        if (error instanceof IndexApiError && error.code === "PROFILE_CONFLICT") {
          await client.invalidateQueries({ queryKey: profileQuery.queryKey });
        }
        throw new Error(indexErrorMessage(error));
      }
    },
    onSuccess: async (profile, change) => {
      if (
        change.action === "hideRepository" ||
        change.action === "restoreRepository" ||
        change.action === "deleteRepository"
      ) {
        void client.invalidateQueries({ queryKey: ["interviews", "detail"] });
        void client.invalidateQueries({ queryKey: ["storage"] });
      }
      if (change.action === "deleteRepository")
        void client.invalidateQueries({ queryKey: ["profile-sources"] });
      await client.cancelQueries({ queryKey: profileQuery.queryKey, exact: true });
      void client.invalidateQueries({ queryKey: repositoriesQuery.queryKey });
      client.setQueryData<Profile>(profileQuery.queryKey, (old) =>
        old && old.revision > profile.revision ? old : profile,
      );
    },
  });
}
