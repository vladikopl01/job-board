"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { FileInput, FileInputTrigger } from "@ui-sdk/react/file-input";
import { FileTextIcon, PaperclipIcon, PlusIcon, UnlinkIcon } from "lucide-react";
import { useEffect, useId, useReducer, useRef } from "react";
import { ZodError } from "zod";

import { InfoTip } from "@/components/info-tip";
import { RequestMessage } from "@/components/inline-command";
import { Button } from "@/components/ui/button";
import { TextTooltip } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { ExternalLink } from "@/components/ui/external-link";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectGroup,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { indexErrorMessage } from "@/features/jobs/api";

import { useOpenSourceFile } from "./open-file";
import { isHiddenSource, isLinkedIn, sourceAddress, sourceMentions } from "./mentions";
import { saveSource, sourcesQuery } from "./queries";
import { maxUploadBytes, sourceKinds, type SourceKind } from "./schemas";

const names = {
  github: "GitHub account",
  repository: "GitHub repository",
  website: "Personal website",
  social: "Social profile",
  employer: "Employer website",
  file: "CV or other file",
};
const shortNames = {
  github: "GitHub",
  repository: "Repo",
  website: "Website",
  social: "Social",
  employer: "Employer",
  file: "File",
};
const access = {
  github: "GitHub CLI can read your contributions in public and accessible private repositories.",
  repository: "GitHub CLI reads this repo. A username identifies your contributions.",
  website: "Only this public page is shared.",
  social: "Use a public profile that opens without signing in.",
  employer: "Use a public company page.",
  file: "PDF, Markdown or text up to 5 MiB. Storage keeps the original.",
};
const options = sourceKinds.map((value) => ({ value, label: names[value] }));

function SourceLabel({ label }: { label: string }) {
  const match = /^https?:\/\/(?:www\.)?([^/]+)(.*)$/iu.exec(label);
  if (!match) return <span className="block min-w-0 truncate">{label}</span>;
  return (
    <span
      dir="ltr"
      className="block min-w-0 truncate text-start font-normal text-muted-foreground-strong"
    >
      <span className="font-medium text-primary">{match[1]}</span>
      <span>{match[2] === "/" ? "" : match[2]}</span>
    </span>
  );
}

function encodeFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Couldn’t read this file. Try another one."));
    reader.readAsDataURL(file);
  });
}

type SourceDraft = {
  omitted: string[];
  adding: boolean;
  kind: SourceKind;
  value: string;
  username: string;
  files: File[];
  fileError: string;
  linkedInCopy: boolean;
};
const emptyFields = { linkedInCopy: false, value: "", username: "", files: [], fileError: "" };

export function useSourceDraft(hidden: string[] = []) {
  const sources = useQuery({
    ...sourcesQuery,
    select: (rows) => rows.filter((row) => !isHiddenSource(row, hidden)),
  });
  const [values, update] = useReducer(
    (current: SourceDraft, changes: Partial<SourceDraft>) => ({ ...current, ...changes }),
    { omitted: [], adding: false, kind: "github", ...emptyFields },
  );
  const sourceIds = (sources.data ?? [])
    .filter((row) => !values.omitted.includes(row.id))
    .map((row) => row.id);
  return { sources, values, update, sourceIds };
}

export function SourceManager({
  draft,
  researching = false,
  onCopyAdded,
}: {
  draft: ReturnType<typeof useSourceDraft>;
  researching?: boolean;
  onCopyAdded?: (token: string) => void;
}) {
  const { sources, values, update } = draft;
  const addButton = useRef<HTMLButtonElement>(null);
  const { omitted, adding, kind, value, username, files, fileError, linkedInCopy } = values;
  const formId = useId();
  const addressInput = useRef<HTMLInputElement>(null);
  const usernameInput = useRef<HTMLInputElement>(null);
  const chooseFile = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (linkedInCopy) chooseFile.current?.focus();
  }, [linkedInCopy]);
  const save = useMutation({
    mutationFn: async (disconnectId: string | null, { client }) => {
      const file = files[0];
      const input = disconnectId
        ? { kind: "disconnect", id: disconnectId }
        : kind === "file" && file
          ? { kind, name: file.name, content: await encodeFile(file) }
          : { kind, value, ...(kind === "repository" && username.trim() && { username }) };
      return saveSource(client, input);
    },
    onSuccess: (rows, disconnectId) => {
      if (!disconnectId && linkedInCopy) {
        const file = sourceMentions(rows).find(
          (entry) =>
            entry.kind === "file" &&
            entry.label === files[0]?.name.trim() &&
            !sources.data?.some((row) => row.id === entry.id),
        );
        if (file) onCopyAdded?.(file.token);
      }
      if (!disconnectId) update({ ...emptyFields, adding: false });
      addButton.current?.focus();
    },
  });
  const openFile = useOpenSourceFile();
  const issue = save.error instanceof ZodError ? save.error.issues[0] : undefined;
  const valueError = issue?.path[0] === "value" ? issue.message : null;
  const usernameError = issue?.path[0] === "username" ? issue.message : null;
  const sourceError =
    fileError || (!valueError && !usernameError && (issue?.message ?? save.error?.message));
  const sourcesList = sources.data ?? [];
  const selected = draft.sourceIds.length;
  useEffect(() => {
    if (issue?.path[0] === "value") addressInput.current?.focus();
    if (issue?.path[0] === "username") usernameInput.current?.focus();
  }, [issue]);

  return (
    <div className="flex min-w-0 flex-col gap-2 text-xs/relaxed">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-muted-foreground tabular-nums">
          {sources.isPending
            ? "Loading sources…"
            : researching
              ? "Connected sources"
              : sourcesList.length
                ? selected + " of " + sourcesList.length + " selected"
                : "GitHub, web pages or files"}
          {sourcesList.length > 0 && (
            <InfoTip label="About sources">
              Codex sees the names and links you select. Type $ to mention specific sources for one
              message. Disconnecting keeps saved statements and files.
            </InfoTip>
          )}
        </div>
        <Button
          ref={addButton}
          type="button"
          variant={adding ? "ghost" : "outline"}
          aria-expanded={adding}
          aria-controls={adding ? formId : undefined}
          disabled={save.isPending}
          focusableWhenDisabled
          onClick={() => {
            save.reset();
            update({ ...emptyFields, adding: !adding });
          }}
        >
          {!adding && <PlusIcon aria-hidden="true" data-icon="inline-start" />}
          {adding ? "Close" : "Add source"}
        </Button>
      </div>
      {sources.isError && (
        <div className="flex items-center justify-between gap-2">
          <FieldError>Couldn’t load your sources.</FieldError>
          <Button type="button" variant="outline" onClick={() => void sources.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {adding && (
        <form
          id={formId}
          noValidate
          className="flex min-w-0 flex-col gap-2 rounded-lg border p-2"
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!save.isPending) save.mutate(null);
          }}
        >
          <div className="grid min-w-0 grid-cols-[minmax(5.75rem,1fr)_minmax(0,2fr)] items-start gap-2">
            <Field className="min-w-0">
              <FieldLabel className="sr-only">Source type</FieldLabel>
              <Select<SourceKind>
                items={options}
                value={kind}
                disabled={save.isPending}
                onValueChange={(next) => {
                  if (!next || next === kind) return;
                  save.reset();
                  update({ ...emptyFields, kind: next });
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue truncate>{shortNames[kind]}</SelectValue>
                </SelectTrigger>
                <SelectContent className="min-w-40">
                  <SelectGroup>
                    {options.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            {kind === "file" ? (
              <FileInput
                className="flex min-w-0 flex-wrap items-center gap-1"
                aria-label="CV or other file"
                value={files}
                onValueChange={(next) => {
                  update({ files: next, fileError: "" });
                  save.reset();
                }}
                disabled={save.isPending}
                minSize={1}
                maxSize={maxUploadBytes}
                accept={[".pdf", ".txt", ".md"]}
                onReject={() => {
                  update({
                    files: [],
                    fileError: "Choose a PDF, Markdown or text file up to 5 MiB.",
                  });
                }}
              >
                <FileInputTrigger
                  ref={chooseFile}
                  render={<Button type="button" variant="outline" />}
                >
                  <PaperclipIcon aria-hidden="true" data-icon="inline-start" />
                  {files.length ? "Replace file" : "Choose file"}
                </FileInputTrigger>
                {files[0] && <span className="min-w-0 truncate">{files[0].name}</span>}
              </FileInput>
            ) : (
              <Field invalid={!!valueError} className="min-w-0 gap-1">
                <FieldLabel className="sr-only">
                  {kind === "github" ? "GitHub username" : names[kind]}
                </FieldLabel>
                <Input
                  ref={addressInput}
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode={kind === "github" || kind === "repository" ? "text" : "url"}
                  required
                  autoComplete="off"
                  disabled={save.isPending}
                  value={value}
                  onValueChange={(text) => {
                    update({ value: text });
                    save.reset();
                  }}
                  placeholder={
                    kind === "github"
                      ? "GitHub username"
                      : kind === "repository"
                        ? "owner/repository"
                        : "https://example.com"
                  }
                />
                <FieldError>{valueError}</FieldError>
              </Field>
            )}
            {kind === "repository" && (
              <Field invalid={!!usernameError} className="col-start-2 min-w-0 gap-1">
                <FieldLabel className="sr-only">GitHub username (optional)</FieldLabel>
                <Input
                  ref={usernameInput}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Username (optional)"
                  value={username}
                  disabled={save.isPending}
                  onValueChange={(text) => {
                    update({ username: text });
                    save.reset();
                  }}
                />
                <FieldError>{usernameError}</FieldError>
              </Field>
            )}
          </div>
          <p className="text-muted-foreground-strong">
            {linkedInCopy
              ? "Choose your LinkedIn profile PDF or a text export. You can review the message before sending."
              : access[kind]}
          </p>
          {save.variables === null || fileError ? (
            <FieldError>{sourceError && <RequestMessage>{sourceError}</RequestMessage>}</FieldError>
          ) : null}
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Codex may process extracts remotely.</span>
            <Button
              type="submit"
              variant="outline"
              disabled={save.isPending || (kind === "file" && !files.length)}
              data-agent-confirm="Allows research of this source."
            >
              {save.isPending && save.variables === null ? "Connecting…" : "Connect source"}
            </Button>
          </div>
        </form>
      )}
      {sourcesList.length > 0 && (
        <>
          <ul className="divide-y">
            {sourcesList.map((row) => {
              const href = sourceAddress(row.kind, row.label);
              const label =
                row.kind === "repository" ? "https://github.com/" + row.label : (href ?? row.label);
              return (
                <li key={row.id} className="flex min-w-0 items-center gap-3 py-1">
                  <div className="flex min-w-0 flex-1 items-center gap-0.5">
                    {researching ? (
                      <span className="min-w-0">
                        <SourceLabel label={label} />
                      </span>
                    ) : (
                      <Field orientation="horizontal" className="w-fit min-w-0">
                        <Checkbox
                          checked={!omitted.includes(row.id)}
                          onCheckedChange={(checked) =>
                            update({
                              omitted: checked
                                ? omitted.filter((id) => id !== row.id)
                                : [...omitted, row.id],
                            })
                          }
                        />
                        <FieldLabel className="min-h-7 min-w-0 flex-1">
                          <span className="sr-only">Include {label}</span>
                          <span aria-hidden="true" className="min-w-0 flex-1">
                            <SourceLabel label={label} />
                          </span>
                        </FieldLabel>
                      </Field>
                    )}
                    {row.kind === "file" ? (
                      <TextTooltip text="Open file">
                        <Button
                          type="button"
                          size="icon"
                          variant="muted-ghost"
                          aria-label={"Open " + label}
                          data-agent-confirm="Opens the file in a local app."
                          disabled={openFile.isPending || save.isPending}
                          onClick={() => openFile.mutate(row.id)}
                        >
                          <FileTextIcon aria-hidden="true" />
                        </Button>
                      </TextTooltip>
                    ) : href ? (
                      <ExternalLink
                        variant="ghost"
                        iconOnly
                        href={href}
                        aria-label={"Open " + href + " in a new tab"}
                      />
                    ) : null}
                  </div>
                  {href && isLinkedIn(new URL(href)) && !researching && !adding && (
                    <TextTooltip text="Add a LinkedIn profile PDF or text export">
                      <Button
                        type="button"
                        variant="muted-ghost"
                        disabled={save.isPending}
                        onClick={() => {
                          save.reset();
                          update({
                            ...emptyFields,
                            kind: "file",
                            adding: true,
                            linkedInCopy: true,
                          });
                        }}
                      >
                        <PaperclipIcon aria-hidden="true" data-icon="inline-start" />
                        Add copy
                      </Button>
                    </TextTooltip>
                  )}
                  <TextTooltip text={"Disconnect " + label}>
                    <Button
                      type="button"
                      size="icon"
                      variant="destructive"
                      aria-label={"Disconnect " + label}
                      data-agent-confirm="Stops research access to this source."
                      disabled={save.isPending}
                      onClick={() => save.mutate(row.id)}
                    >
                      <UnlinkIcon aria-hidden="true" />
                    </Button>
                  </TextTooltip>
                </li>
              );
            })}
          </ul>
          {openFile.error && sourcesList.some((row) => row.id === openFile.variables) && (
            <FieldError>{indexErrorMessage(openFile.error)}</FieldError>
          )}
          {save.variables && (
            <FieldError>{sourceError && <RequestMessage>{sourceError}</RequestMessage>}</FieldError>
          )}
        </>
      )}
    </div>
  );
}
