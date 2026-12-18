import "server-only";

import { lookup } from "node:dns";
import { get } from "node:https";
import type { LookupFunction } from "node:net";
import ipaddr from "ipaddr.js";
import { parse, type DefaultTreeAdapterMap } from "parse5";

import { isLinkedIn } from "../mentions";
import { address } from "../schemas";
import { evidenceText, SourceError } from "./types";

export const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true }, (error, records) => {
    if (error) return callback(error, "", 0);
    const first = records[0];
    if (!first || records.some(({ address }) => ipaddr.parse(address).range() !== "unicast")) {
      return callback(new SourceError("Only public websites are supported."), "", 0);
    }
    // Supply the checked address to this socket. A second lookup could return a private address.
    if (options.all) callback(null, records);
    else callback(null, first.address, first.family);
  });
};

function pageText(html: string, linkedIn: boolean) {
  const nodes: DefaultTreeAdapterMap["node"][] = [parse(html)];
  const ignore = new Set(["script", "style", "noscript", "iframe", "template", "svg"]);
  const text = [];
  let loginForm = false;
  let publicContent = false;
  while (nodes.length) {
    const node = nodes.pop();
    if (!node) break;
    if (
      "tagName" in node &&
      (ignore.has(node.tagName) || node.attrs.some(({ name }) => name === "hidden"))
    )
      continue;
    if (linkedIn && "tagName" in node) {
      // Public profiles can include a sign-in form alongside their experience.
      // Ignore the form, but reject pages that only offer sign-in or a challenge.
      if (
        node.tagName === "title" &&
        node.childNodes.some(
          (child) =>
            "value" in child &&
            /sign in|join linkedin|log in|security verification|just a moment/iu.test(child.value),
        )
      )
        return "";
      if (
        node.attrs.some(
          ({ name, value }) => name === "class" && value.split(/\s+/u).includes("authwall"),
        )
      )
        return "";
      if (node.tagName === "form") {
        if (node.attrs.some(({ value }) => /login-submit|checkpoint\/challenge/iu.test(value)))
          loginForm = true;
        continue;
      }
      if (node.tagName === "h1" || node.tagName === "section") publicContent = true;
    }
    if ("value" in node) text.push(node.value);
    if ("childNodes" in node) {
      for (let i = node.childNodes.length - 1; i >= 0; i--) {
        const child = node.childNodes[i];
        if (child) nodes.push(child);
      }
    }
  }
  return loginForm && !publicContent ? "" : text.join(" ");
}

function canonicalProfile(original: URL, location: string) {
  if (!URL.canParse(location, original)) return;
  const target = new URL(location, original);
  const profile = (url: URL) => url.pathname.replace(/\/$/u, "").toLowerCase();
  if (
    !["www.linkedin.com", "linkedin.com"].includes(target.hostname) ||
    !/^\/in\/[^/]+$/u.test(profile(original)) ||
    profile(target) !== profile(original) ||
    target.href === original.href
  )
    return;
  return address.safeParse(target.href).data;
}

export async function readPage(url: string, signal: AbortSignal) {
  const page = new URL(address.parse(url));
  const linkedIn = isLinkedIn(page);
  const unreadable = new SourceError(
    linkedIn
      ? "LinkedIn didn’t return a public profile. Choose Add copy beside the LinkedIn link in Sources, or paste your experience here."
      : "This page is unavailable. Try a public link or upload a copy.",
  );
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  async function fetchPage(href: string, canonical: boolean): Promise<string> {
    const response = await new Promise<import("node:http").IncomingMessage>((resolve, reject) => {
      get(
        href,
        {
          lookup: publicLookup,
          agent: false,
          signal: timeout,
          headers: { Accept: "text/html, text/plain", "Accept-Encoding": "identity" },
        },
        resolve,
      ).on("error", reject);
    });
    try {
      // A public profile can add www or a trailing slash. Never follow sign-in, tracking
      // or off-site redirects, and re-check the public address on the second connection.
      if (
        linkedIn &&
        !canonical &&
        response.headers.location &&
        [301, 302, 303, 307, 308].includes(response.statusCode ?? 0)
      ) {
        const next = canonicalProfile(page, response.headers.location);
        if (next) return fetchPage(next, true);
      }
      const mime = response.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
      if (response.statusCode !== 200 || (mime !== "text/html" && mime !== "text/plain")) {
        throw unreadable;
      }
      const chunks: Buffer[] = [];
      let total = 0;
      for await (const chunk of response) {
        total += chunk.length;
        if (total > 1024 * 1024)
          throw new SourceError("This page exceeds 1 MB. Upload an excerpt.");
        chunks.push(chunk);
      }
      const content = Buffer.concat(chunks).toString("utf8");
      const text = mime === "text/html" ? pageText(content, linkedIn) : content;
      if (linkedIn && !text.trim()) throw unreadable;
      return evidenceText(text);
    } finally {
      response.destroy();
    }
  }
  return fetchPage(page.href, false);
}
