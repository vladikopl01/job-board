import type { JobDetail, JobListItem } from "./schemas";

const timestamp = "2026-01-12T09:00:00.000Z";

export const jobDetailsSample: JobDetail = {
  id: "00000000-0000-4000-8000-000000000001",
  boardId: "00000000-0000-4000-8000-000000000002",
  company: "Example Company",
  provider: "ashby",
  sourceHost: "jobs.ashbyhq.com",
  canonicalUrl: "https://jobs.ashbyhq.com/example",
  externalReference: "sample",
  title: "Senior Software Engineer",
  descriptionPlain:
    "Develop the tools and services that support our customers. You’ll work with design and engineering to improve the product, ship reliable features, and make it easier to use.\n\nYou’ll collaborate with a small team across engineering and product.",
  descriptionHtml: null,
  jobUrl: "https://example.com/job",
  applyUrl: "https://example.com/apply",
  locations: [{ text: "London, United Kingdom", country: "GB", address: null }],
  workplaceType: "hybrid",
  department: "Engineering",
  team: "Product Infrastructure",
  employmentType: "FullTime",
  compensation: null,
  publishedAt: null,
  firstSeenAt: timestamp,
  lastSeenAt: timestamp,
  readAt: null,
  boardArchivedAt: null,
  unavailableAt: null,
  unavailableReason: null,
};

const exampleRoles = [
  "Senior Software Engineer",
  "Product Designer",
  "Infrastructure Engineer, Core Platform",
  "Technical Program Manager",
];

export function jobLoadingSamples({
  history,
  read,
}: {
  history: boolean;
  read: boolean;
}): JobListItem[] {
  return exampleRoles.map((title, index) => ({
    ...jobDetailsSample,
    id: `job-sample-${index}`,
    title,
    readAt: read ? timestamp : null,
    unavailableAt: history ? timestamp : null,
    unavailableReason: history ? "missing" : null,
  }));
}
