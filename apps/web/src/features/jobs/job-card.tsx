import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { useRef } from "react";

import { AppBadge } from "@/components/app-badge";
import { SelectableCard, SelectableCardToggle } from "@/components/ui/selectable-card";
import { TextTooltip } from "@/components/ui/tooltip";
import { ProviderBadge } from "@/features/boards/provider-badge";
import { CompanyLink } from "./company-link";
import { ApplyLink } from "./apply-link";
import { PostingLink } from "./posting-link";

import { locationSummary, workplaceLabel } from "./labels";
import { ReadStateButton } from "./read-state-controls";
import type { JobListItem } from "./schemas";
import { JobAvailabilityBadge, ReadStatusBadge } from "./job-badges";

export function JobCard({
  job,
  history,
  selection,
  readPending,
  onRead,
  href,
  active = false,
  onOpen,
  presentation = "list",
  showReadStatus = true,
}: {
  job: JobListItem;
  history: boolean;
  selection: { selected: boolean; disabled: boolean; onSelect: () => void } | null;
  readPending: boolean;
  onRead: () => void;
  href?: string;
  active?: boolean;
  onOpen?: () => void;
  presentation?: "list" | "card";
  showReadStatus?: boolean;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const company = useRef<HTMLParagraphElement>(null);
  const location = useRef<HTMLParagraphElement>(null);
  const locationLimit = presentation === "card" ? 1 : 2;
  const workplace = job.workplaceType === "unknown" ? "" : workplaceLabel(job.workplaceType);
  const placeSummary = locationSummary(job.locations, locationLimit) || "Location not specified";
  return (
    <SelectableCard
      data-posting-id={job.id}
      className={presentation === "card" ? "min-h-44" : undefined}
      highlighted={selection?.selected || active}
      selectionControl={
        selection ? (
          <SelectableCardToggle
            data-job-select
            aria-label={`Select ${job.title} at ${job.company}`}
            aria-pressed={selection.selected}
            disabled={selection.disabled}
            onClick={selection.onSelect}
          />
        ) : null
      }
    >
      <div className="flex min-w-0 items-center gap-2">
        <h2 ref={title} className="min-w-0 flex-1 truncate font-semibold">
          <PostingLink
            href={href ?? `/jobs/${job.id}`}
            aria-current={active ? "true" : undefined}
            onOpen={onOpen}
            tooltip={job.title}
            overflowRef={title}
            variant="heading"
            stretch={!selection}
          >
            {job.title || "Untitled posting"}
          </PostingLink>
        </h2>
        <CheckIcon
          aria-hidden="true"
          className={cn("size-4 text-primary", !selection?.selected && "invisible")}
        />
      </div>
      <p ref={company} className="truncate">
        <span className="text-muted-foreground">at </span>
        <CompanyLink job={job} overflowRef={company} />
      </p>
      <TextTooltip
        text={[job.locations.map((place) => place.text).join(", "), workplace]
          .filter(Boolean)
          .join(" · ")}
        type="label"
        shouldOpen={() =>
          job.locations.length > locationLimit ||
          (!!location.current && location.current.scrollWidth > location.current.clientWidth)
        }
      >
        <p ref={location} className="truncate text-sm text-muted-foreground">
          {[placeSummary, workplace].filter(Boolean).join(" · ")}
        </p>
      </TextTooltip>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
        <ProviderBadge provider={job.provider} sourceHost={job.sourceHost} />
        {showReadStatus ? <ReadStatusBadge readAt={job.readAt} /> : null}
        {history ? <JobAvailabilityBadge job={job} /> : null}
        {history && job.boardArchivedAt && job.unavailableReason ? (
          <AppBadge variant="muted">Board archived</AppBadge>
        ) : null}
        <div className="pointer-events-auto relative z-10 ms-auto flex max-w-full items-center gap-2">
          <ReadStateButton
            iconOnly={presentation !== "list"}
            readAt={job.readAt}
            disabled={readPending}
            onClick={onRead}
          />
          <ApplyLink applyUrl={job.applyUrl} iconOnly={presentation !== "list"} />
        </div>
      </div>
    </SelectableCard>
  );
}
