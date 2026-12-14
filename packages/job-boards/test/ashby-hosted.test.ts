import { expect, it, vi } from "vitest";

import { identifyBoardUrl } from "../src/index.ts";
import { createFeedSession, feedLimits, fetchSnapshot } from "../src/server.ts";

const boardUrl = "https://jobs.ashbyhq.com/Example%20Labs";
const firstId = "59005e62-6139-4bf1-afc3-fc405978734f";
const secondId = "8077f434-f46e-42f0-96df-77f15fbe37e9";

function hostedPage(data: object, structuredData?: object) {
  return new Response(
    `<script>
      window.__appData = ${JSON.stringify({
        organization: { hostedJobsPageSlug: "Example Labs" },
        ...data,
      })};
      throw new Error("This is provider JavaScript");
    </script>
    ${structuredData ? `<script type="application/ld+json">${JSON.stringify(structuredData)}</script>` : ""}`,
    { headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

function hostedBoard(...ids: string[]) {
  return hostedPage({ jobBoard: { stealthAccess: false, jobPostings: ids.map((id) => ({ id })) } });
}

function hostedPosting(id: string) {
  return hostedPage(
    {
      posting: {
        id,
        isListed: true,
        title: "Protocol engineer",
        descriptionHtml: '<p>Build "tools" with JSON like {"ready":true};</p>',
        locationName: "Madrid",
        locationAddress: { addressCountry: "ESP" },
        secondaryLocationNames: ["EU only"],
        departmentName: "Engineering",
        teamNames: ["Engineering", "Protocols"],
        employmentType: "FullTime",
        workplaceType: "Remote",
        compensationTierSummary: "EUR 80k",
      },
    },
    { "@type": "JobPosting", identifier: { value: id }, datePosted: "2026-09-02" },
  );
}

function snapshot(fetcher: typeof fetch, url = boardUrl, limits = feedLimits) {
  const result = identifyBoardUrl(url);
  if (!result.success) throw new Error(result.message);
  return fetchSnapshot(
    result.source,
    createFeedSession({ signal: new AbortController().signal, fetcher, limits }),
  );
}

it("reads the complete hosted snapshot after an Ashby API 404", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedBoard(firstId, secondId))
    .mockResolvedValueOnce(hostedPosting(firstId))
    .mockResolvedValueOnce(hostedPosting(secondId));

  const { postings } = await snapshot(fetcher, boardUrl, { ...feedLimits, pages: 4 });
  expect(postings.map(({ externalReference }) => externalReference)).toEqual([firstId, secondId]);
  expect(postings[0]).toMatchObject({
    jobUrl: `${boardUrl}/${firstId}`,
    applyUrl: `${boardUrl}/${firstId}/application`,
    descriptionPlain: 'Build "tools" with JSON like {"ready":true};',
    locations: [
      { text: "Madrid", country: "ESP" },
      { text: "EU only", country: null },
    ],
    department: "Engineering",
    team: "Protocols",
    workplaceType: "remote",
    compensation: { compensationTierSummary: "EUR 80k" },
    publishedAt: "2026-09-02",
  });
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    "https://api.ashbyhq.com/posting-api/job-board/Example%20Labs?includeCompensation=true",
    boardUrl,
    `${boardUrl}/${firstId}`,
    `${boardUrl}/${secondId}`,
  ]);
  expect(fetcher.mock.calls[1]?.[1]).toMatchObject({
    redirect: "error",
    credentials: "omit",
    headers: { Accept: "text/html" },
  });
});

it.each([
  [boardUrl, 503],
  ["https://jobs.lever.co/example", 404],
])("keeps the existing refresh failure for %s with HTTP %s", async (url, status) => {
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status }));
  await expect(snapshot(fetcher, url)).rejects.toMatchObject({ code: "TRANSPORT" });
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("requires a complete board even when the hosted page has no postings", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedPage({ jobBoard: null }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedBoard());

  await expect(snapshot(fetcher)).rejects.toMatchObject({ code: "INVALID_FEED" });
  await expect(snapshot(fetcher)).resolves.toEqual({ postings: [] });
});

it.each([
  ["missing", () => new Response(null, { status: 404 }), "TRANSPORT"],
  ["mismatched", () => hostedPosting(firstId), "INVALID_FEED"],
])("rejects the whole hosted snapshot if a detail page is %s", async (_label, detail, code) => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedBoard(firstId, secondId))
    .mockResolvedValueOnce(hostedPosting(firstId))
    .mockResolvedValueOnce(detail());

  await expect(snapshot(fetcher)).rejects.toMatchObject({ code });
  expect(fetcher).toHaveBeenCalledTimes(4);
});

it("counts the API 404 and hosted pages in the same request limit", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedBoard(firstId));

  await expect(snapshot(fetcher, boardUrl, { ...feedLimits, pages: 2 })).rejects.toMatchObject({
    code: "LIMIT",
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("skips every detail request when only part of the hosted board would fit", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(hostedBoard(firstId, secondId))
    .mockResolvedValueOnce(hostedPosting(firstId));

  await expect(snapshot(fetcher, boardUrl, { ...feedLimits, pages: 3 })).rejects.toMatchObject({
    code: "LIMIT",
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});
