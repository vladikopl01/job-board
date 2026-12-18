"use client";

import { skipToken, useQuery } from "@tanstack/react-query";
import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { listBoards } from "@/features/boards/api";
import { boardsQueryKey } from "@/features/boards/queries";
import { jobDetailQuery } from "@/features/jobs/queries";

export function AppBreadcrumbs({ pathname }: { pathname: string }) {
  const section = pathname.startsWith("/inbox")
    ? "Inbox"
    : pathname.startsWith("/jobs")
      ? "Jobs"
      : pathname.startsWith("/boards")
        ? "Boards"
        : pathname === "/profile"
          ? "Profile"
          : "Dashboard";
  const jobId = pathname.startsWith("/jobs/") ? pathname.split("/")[2] : undefined;
  const boardId = pathname.startsWith("/boards/") ? pathname.split("/")[2] : undefined;
  // Observe the same cache as the detail page; breadcrumbs never mark a visit.
  const job = useQuery(jobDetailQuery(jobId));
  const boards = useQuery({
    queryKey: boardsQueryKey,
    queryFn: boardId ? listBoards : skipToken,
  });
  const board = boards.data?.find((item) => item.id === boardId);
  const detail = jobId
    ? (job.data?.posting.title ?? "Posting")
    : boardId
      ? (board?.displayName ?? "Board")
      : null;

  if (!detail)
    return (
      <h1
        id="workspace-heading"
        tabIndex={-1}
        className="text-sm font-medium outline-ring focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {section}
      </h1>
    );
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        <BreadcrumbItem className="shrink-0">
          <BreadcrumbLink
            render={
              <Link
                href={boardId ? `/boards${board?.archivedAt ? "?view=archived" : ""}` : "/jobs"}
              />
            }
          >
            {section}
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage truncate>{detail}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
