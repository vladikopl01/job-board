import type { ReactNode } from "react";

import { ExternalLink } from "@/components/ui/external-link";
import { compensationSummary } from "./compensation";
import { employmentLabel, workplaceLabel } from "./labels";
import type { JobDetail } from "./schemas";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="font-medium whitespace-pre-wrap wrap-anywhere">{children}</dd>
    </div>
  );
}

export function JobFacts({ job }: { job: JobDetail }) {
  const compensation = job.compensation === null ? null : compensationSummary(job.compensation);
  return (
    <dl className="grid gap-x-8 gap-y-5 @sm/posting:grid-cols-2 @2xl/posting:grid-cols-3">
      {job.locations.length ? (
        <Fact label={job.locations.length === 1 ? "Location" : "Locations"}>
          {job.locations.map((location) => location.text).join(", ")}
        </Fact>
      ) : null}
      <Fact label="Workplace">{workplaceLabel(job.workplaceType)}</Fact>
      {job.employmentType ? (
        <Fact label="Employment">{employmentLabel(job.employmentType)}</Fact>
      ) : null}
      {job.department ? <Fact label="Department">{job.department}</Fact> : null}
      {job.team && job.team !== job.department ? <Fact label="Team">{job.team}</Fact> : null}
      {job.compensation !== null ? (
        <Fact label="Compensation">
          {compensation || <ExternalLink href={job.jobUrl}>See employer posting</ExternalLink>}
        </Fact>
      ) : null}
    </dl>
  );
}
