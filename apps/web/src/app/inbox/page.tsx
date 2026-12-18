import type { Metadata } from "next";
import { connection } from "next/server";

import { WorkspaceHeaderActions } from "@/components/workspace-header-actions";
import { JobsClient } from "@/features/jobs/jobs-client";
import { UnreadCount, UnreadCountRetry } from "@/features/jobs/unread-count";

export const metadata: Metadata = { title: "Inbox · Job board" };

export default async function InboxPage() {
  await connection();
  return (
    <>
      <WorkspaceHeaderActions>
        <div className="flex items-center gap-2">
          <UnreadCount />
          <UnreadCountRetry />
        </div>
      </WorkspaceHeaderActions>
      <JobsClient mode="inbox" />
    </>
  );
}
