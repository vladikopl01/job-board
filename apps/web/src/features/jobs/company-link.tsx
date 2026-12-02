import type { RefObject } from "react";
import { EntityLink } from "@/components/ui/entity-link";

import type { JobListItem } from "./schemas";

export function CompanyLink({
  job,
  presentation = "text",
  overflowRef,
}: {
  job: Pick<JobListItem, "boardId" | "boardArchivedAt" | "company">;
  presentation?: "text" | "button";
  overflowRef?: RefObject<HTMLElement | null>;
}) {
  const href = `/boards/${job.boardId}${job.boardArchivedAt ? "?view=history" : ""}`;
  return (
    <EntityLink
      href={href}
      tooltip={job.company}
      overflowRef={overflowRef}
      variant={presentation === "button" ? "table" : "inline"}
    >
      {job.company}
    </EntityLink>
  );
}
