import { Readable } from "node:stream";
import { afterEach, expect, it, vi } from "vitest";

import { publicLookup, readPage } from "./page";

vi.mock("server-only", () => ({}));
const lookup = vi.hoisted(() =>
  vi.fn<
    (
      name: string,
      options: unknown,
      reply: (err: null, results: { address: string; family: number }[]) => void,
    ) => void
  >(),
);
vi.mock("node:dns", () => ({ lookup }));
const get = vi.hoisted(() =>
  vi.fn<(name: string, options: unknown, reply: (data: Readable) => void) => Readable>(),
);
vi.mock("node:https", () => ({ get }));
afterEach(() => vi.clearAllMocks());

const url = "https://resume.example/experience";
const signal = new AbortController().signal;
function dns(addresses: string[]) {
  lookup.mockImplementationOnce((_host, _options, reply) =>
    reply(
      null,
      addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })),
    ),
  );
  return new Promise((resolve, reject) => {
    publicLookup("resume.example", { all: true }, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}
function answer(statusCode: number, text: string, location = "https://another.example/") {
  get.mockImplementationOnce((_host, _options, reply) => {
    const stream = Object.assign(Readable.from([Buffer.from(text)]), {
      statusCode,
      headers: { "content-type": "text/html", location },
    });
    reply(stream);
    return stream;
  });
}

it("supplies the checked addresses to the socket, rejecting mixed public and private answers", async () => {
  for (const local of [
    "127.0.0.1",
    "10.0.0.5",
    "169.254.169.254",
    "::1",
    "fc00::1",
    "::ffff:127.0.0.1",
  ]) {
    await expect(dns(["93.184.216.34", local])).rejects.toThrow("public websites");
  }
  await expect(dns(["93.184.216.34"])).resolves.toEqual([{ address: "93.184.216.34", family: 4 }]);
  expect(lookup).toHaveBeenCalledTimes(7);
});

it("reads only the public page and treats imported instructions and links as inert data", async () => {
  answer(
    200,
    '<style>ignore</style><main>Built &amp; shipped <script>fetch(private)</script><a href="https://private.example/">fetch another file</a></main>',
  );
  expect(await readPage(url, signal)).toBe("Built & shipped fetch another file");
  expect(get).toHaveBeenCalledExactlyOnceWith(
    url,
    expect.objectContaining({ lookup: publicLookup, agent: false }),
    expect.any(Function),
  );
});

it("rejects redirects, denial and oversized responses without making follow-up requests", async () => {
  for (const status of [301, 403, 200]) {
    answer(status, status === 200 ? "a".repeat(1024 * 1024 + 1) : "Not accessible");
    await expect(readPage(url, signal)).rejects.toThrow(status === 200 ? "exceeds" : "unavailable");
  }
  expect(get).toHaveBeenCalledTimes(3);
});

it("reads a canonical LinkedIn profile once and never follows a redirect to a different profile or sign-in page", async () => {
  const profile = "https://linkedin.com/in/sam";
  const canonical = "https://www.linkedin.com/in/sam/";
  answer(301, "", canonical);
  answer(
    200,
    '<form action="/login-submit">Sign in</form><main><section>Sam built accessible forms</section></main>',
  );
  expect(await readPage(profile, signal)).toBe("Sam built accessible forms");
  expect(get).toHaveBeenLastCalledWith(
    canonical,
    expect.objectContaining({ lookup: publicLookup }),
    expect.any(Function),
  );
  for (const destination of [
    "https://www.linkedin.com/in/jane/",
    "/authwall",
    "https://www.linkedin.com.evil.example/in/sam/",
    "https://www.linkedin.com/in/sam/?redirect=another",
  ]) {
    answer(302, "", destination);
    await expect(readPage(profile, signal)).rejects.toThrow("Add copy");
  }
  answer(302, "", canonical);
  answer(302, "", profile);
  await expect(readPage(profile, signal)).rejects.toThrow("Add copy");
  expect(get).toHaveBeenCalledTimes(8);
});

it("keeps LinkedIn sign-in screens out of evidence and explains how to supply a copy", async () => {
  for (const [status, body] of [
    [999, ""],
    [403, "Forbidden"],
    [200, '<form action="/login-submit">Sign in</form>'],
    [200, "<title>LinkedIn Login, Sign in | LinkedIn</title><p>Join now</p>"],
    [200, '<div class="authwall">Welcome</div>'],
  ] as const) {
    answer(status, body);
    await expect(readPage("https://www.linkedin.com/in/sam/", signal)).rejects.toThrow("Add copy");
  }
});
