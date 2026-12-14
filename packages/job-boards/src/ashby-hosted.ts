import { parse, type DefaultTreeAdapterTypes } from "parse5";
import { z } from "zod";

import { jsonValueSchema, normalizedPostingSchema } from "./posting.ts";
import { FeedError, type FeedSession } from "./transport.ts";

const appDataPrefix = /^\s*window\.__appData\s*=\s*(?=\{)/u;
const pageSchema = z.looseObject({
  organization: z.object({ hostedJobsPageSlug: z.string() }),
  maintenanceMode: z.literal(false).optional(),
});
const boardSchema = z.object({
  stealthAccess: z.literal(false),
  jobPostings: z.array(z.object({ id: z.uuid() })),
});

const optionalText = z.string().nullish();
const postingSchema = z.looseObject({
  id: z.uuid(),
  isListed: z.literal(true),
  descriptionHtml: z.string().min(1),
  locationName: optionalText,
  locationAddress: jsonValueSchema.nullish(),
  secondaryLocationNames: z.array(z.string()).nullish(),
  departmentExternalName: optionalText,
  departmentName: optionalText,
  teamNames: z.array(z.string()).nullish(),
  compensationTierSummary: optionalText,
  scrapeableCompensationSalarySummary: optionalText,
  compensationTiers: z.array(jsonValueSchema).nullish(),
});

const structuredPostingSchema = z.looseObject({
  "@type": z.literal("JobPosting"),
  identifier: z.object({ value: z.uuid() }),
  datePosted: normalizedPostingSchema.shape.publishedAt.optional(),
});

function parseAppData(script: string, start: number): unknown {
  // The assignment contains a JSON object and can be followed by other statements.
  let depth = 0;
  let inString = false;
  for (let index = start; index < script.length; index += 1) {
    const character = script[index];
    if (character === '"') {
      inString = !inString;
    } else if (inString) {
      if (character === "\\") index += 1;
    } else if (character === "{") {
      depth += 1;
    } else if (character === "}") {
      depth -= 1;
      if (depth === 0) return JSON.parse(script.slice(start, index + 1));
    }
  }
  throw new FeedError("INVALID_FEED", "Ashby returned incomplete data in a hosted page.");
}

function readHostedPage(html: string, boardKey: string) {
  let appData: unknown;
  const structuredScripts: string[] = [];

  function visit(node: DefaultTreeAdapterTypes.Node) {
    if ("tagName" in node && node.tagName === "script") {
      const script = node.childNodes.map((child) => ("value" in child ? child.value : "")).join("");
      const prefix = appDataPrefix.exec(script);
      if (prefix) {
        if (appData !== undefined) {
          throw new FeedError("INVALID_FEED", "Ashby returned ambiguous data in a hosted page.");
        }
        appData = parseAppData(script, prefix[0].length);
      } else if (
        node.attrs.some(({ name, value }) => name === "type" && value === "application/ld+json")
      ) {
        structuredScripts.push(script);
      }
    } else if ("childNodes" in node) {
      node.childNodes.forEach(visit);
    }
  }

  visit(parse(html));
  const data = pageSchema.parse(appData);
  if (data.organization.hostedJobsPageSlug !== boardKey) {
    throw new FeedError("INVALID_FEED", "The hosted Ashby page belongs to a different board.");
  }
  return { data, structuredScripts };
}

function readStructuredPosting(scripts: string[], id: string) {
  for (const script of scripts) {
    try {
      const result = structuredPostingSchema.safeParse(JSON.parse(script));
      if (result.success && result.data.identifier.value === id) return result.data;
    } catch {
      // The posting's primary data is in the Ashby assignment.
    }
  }
  return null;
}

export async function readHostedAshbyJobs({
  boardKey,
  session,
}: {
  boardKey: string;
  session: FeedSession;
}) {
  const boardUrl = new URL(`https://jobs.ashbyhq.com/${encodeURIComponent(boardKey)}`);
  const board = readHostedPage(await session.readHtml(boardUrl), boardKey);
  const { jobPostings } = boardSchema.parse(board.data.jobBoard);
  const ids = new Set(jobPostings.map(({ id }) => id));
  if (ids.size !== jobPostings.length) {
    throw new FeedError("INVALID_FEED", "The board returned duplicate posting references.");
  }
  if (ids.size > session.limits.postings) {
    throw new FeedError("LIMIT", "The board exceeded its posting limit.");
  }
  session.requirePages(ids.size);

  const jobs = [];
  for (const id of ids) {
    const jobUrl = new URL(`${boardUrl.href}/${id}`);
    const page = readHostedPage(await session.readHtml(jobUrl), boardKey);
    const posting = postingSchema.parse(page.data.posting);
    if (posting.id !== id) {
      throw new FeedError(
        "INVALID_FEED",
        "A hosted Ashby posting has a different source reference.",
      );
    }
    const structuredPosting = readStructuredPosting(page.structuredScripts, id);
    const { compensationTierSummary, scrapeableCompensationSalarySummary, compensationTiers } =
      posting;

    jobs.push({
      ...posting,
      jobUrl: jobUrl.href,
      applyUrl: `${jobUrl.href}/application`,
      location: posting.locationName ?? null,
      address: posting.locationAddress ?? null,
      secondaryLocations: (posting.secondaryLocationNames ?? []).map((location) => ({ location })),
      department: posting.departmentExternalName ?? posting.departmentName ?? null,
      team: posting.teamNames?.at(-1) ?? null,
      compensation:
        compensationTierSummary || scrapeableCompensationSalarySummary || compensationTiers?.length
          ? {
              compensationTierSummary: compensationTierSummary ?? null,
              scrapeableCompensationSalarySummary: scrapeableCompensationSalarySummary ?? null,
              compensationTiers: compensationTiers ?? null,
            }
          : null,
      publishedAt: structuredPosting?.datePosted ?? null,
      structuredPosting,
    });
  }
  return jobs;
}
