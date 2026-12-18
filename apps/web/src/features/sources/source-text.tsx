"use client";

import { FileTextIcon } from "lucide-react";
import { createContext, use, useMemo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "@/components/ui/external-link";
import { indexErrorMessage } from "@/features/jobs/api";
import { mentionedRepository, type SourceMention } from "./mentions";
import { useOpenSourceFile } from "./open-file";

function FileMention({ file }: { file: SourceMention }) {
  const open = useOpenSourceFile();
  return (
    <>
      <Button
        type="button"
        size="mention"
        variant="secondary"
        disabled={open.isPending}
        aria-label={"Open " + file.label}
        data-agent-confirm="Opens the file in a local app."
        onClick={() => open.mutate(file.id)}
      >
        <FileTextIcon aria-hidden="true" />
        <span className="truncate">{file.label}</span>
      </Button>
      {open.error && (
        <span role="alert" className="text-destructive">
          {" "}
          {indexErrorMessage(open.error)}
        </span>
      )}
    </>
  );
}

function webAddress(text: string) {
  const candidate = /^https?:\/\//iu.test(text) ? text : "https://" + text;
  if (!URL.canParse(candidate)) return;
  const url = new URL(candidate);
  if (!url.username && !url.password && (url.protocol === "https:" || url.protocol === "http:"))
    return url;
}

function LinkMention({ url }: { url: URL }) {
  const host = url.host.replace(/^www\./iu, "");
  const path = url.pathname.replace(/\/$/u, "");
  const github = host === "github.com" && path.split("/").length >= 3;
  const linkedin = host === "linkedin.com" && path.startsWith("/in/");
  return (
    <ExternalLink
      variant="mention"
      href={url.href}
      aria-label={"Open " + url.href + " in a new tab"}
      truncate
    >
      {github ? (
        <>
          <span className="text-muted-foreground-strong">{path.split("/")[1]}/</span>
          {path.split("/").slice(2).join("/")}
        </>
      ) : (
        <>
          {host}
          <span className="text-muted-foreground-strong">{linkedin ? path.slice(3) : path}</span>
        </>
      )}
    </ExternalLink>
  );
}

// Links in replies never grant research access. Only an unambiguous, connected
// file can produce an open-file action, even in an older transcript.
function sourceReferences(sources: SourceMention[]) {
  const tokens = new Map<string, SourceMention>();
  const labels = new Map<string, SourceMention | null>();
  for (const item of sources) {
    tokens.set(item.token.toLowerCase(), item);
    const label =
      item.kind === "repository"
        ? item.label.split(" · ")[0]
        : item.kind === "file"
          ? item.label
          : item.href?.replace(/^https:\/\/(?:www\.)?/iu, "").replace(/\/$/u, "");
    if (!label) continue;
    const key = label.toLowerCase();
    labels.set(key, labels.has(key) ? null : item);
  }
  const names = [...labels.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  const link =
    /\[[^\]\n]*\]\((https?:\/\/[^\s)]+)\)|(?<![\p{L}\p{N}_@/$])(?:https?:\/\/|www\.|github\.com\/|linkedin\.com\/|x\.com\/|\$[\p{L}]+:)[^\s<>"'’”\]`]+/giu;
  const pattern = names.length
    ? new RegExp(
        link.source +
          "|(?<![\\p{L}\\p{N}_.@/$-])(?:" +
          names.join("|") +
          ")(?![\\p{L}\\p{N}_/-]|\\.\\w)",
        "giu",
      )
    : link;
  return { pattern, tokens, labels };
}

const SourceContext = createContext(sourceReferences([]));

export function SourceTextProvider({
  sources,
  children,
}: {
  sources: SourceMention[];
  children: ReactNode;
}) {
  const value = useMemo(() => sourceReferences(sources), [sources]);
  return <SourceContext value={value}>{children}</SourceContext>;
}

export function SourceText({ children }: { children: string }) {
  const { pattern, tokens, labels } = use(SourceContext);
  const parts: ReactNode[] = [];
  let start = 0;
  for (const match of children.matchAll(pattern)) {
    const raw = match[0];
    const markdown = match[1];
    const text = markdown ?? raw.replace(/[,.!?:;)}]+$/u, "");
    const key = text.toLowerCase();
    const source = tokens.get(key) ?? labels.get(key);
    const repo = mentionedRepository(text);
    const href = source
      ? source.href
      : repo
        ? "https://github.com/" + repo
        : text.startsWith("$") || labels.has(key)
          ? null
          : text;
    const url = href && webAddress(href);
    if (!url && source?.kind !== "file") continue;
    parts.push(children.slice(start, match.index));
    if (url) parts.push(<LinkMention key={match.index} url={url} />);
    else if (source) parts.push(<FileMention key={match.index} file={source} />);
    start = match.index + (markdown ? raw.length : text.length);
  }
  if (!start) return children;
  parts.push(children.slice(start));
  return parts;
}
