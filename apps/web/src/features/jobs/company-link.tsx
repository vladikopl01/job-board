import Link from "next/link";
import { DataTableEntityLink } from "@/components/data-table/data-table-entity-link";

import type { JobListItem } from "./schemas";

export function CompanyLink({
  job,
  presentation = "text",
}: {
  job: Pick<JobListItem, "boardId" | "boardArchivedAt" | "company">;
  presentation?: "text" | "button";
}) {
  const href = `/boards/${job.boardId}${job.boardArchivedAt ? "?view=history" : ""}`;
  if (presentation === "button") {
    return (
      <DataTableEntityLink href={href} title={job.company} prefetch={false}>
        {job.company}
      </DataTableEntityLink>
    );
  }
  return (
    <Link
      href={href}
      prefetch={false}
      className="pointer-events-auto relative z-10 max-w-full rounded-sm px-1 py-0.5 text-foreground outline-ring hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {job.company}
    </Link>
  );
}
