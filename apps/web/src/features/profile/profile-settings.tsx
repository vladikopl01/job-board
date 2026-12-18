"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Trash2Icon } from "lucide-react";
import { useId, useRef, useState } from "react";
import { InfoTip } from "@/components/info-tip";
import { RequestMessage } from "@/components/inline-command";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink } from "@/components/ui/external-link";
import { TextTooltip } from "@/components/ui/tooltip";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { indexErrorMessage } from "@/features/jobs/api";
import { saveSource } from "@/features/sources/queries";
import { repositoryName } from "@/features/sources/schemas";
import { repositoriesQuery, useProfileChange } from "./queries";
import type { Repository } from "./schemas";

export function ProfileSettings() {
  const repositories = useQuery(repositoriesQuery);
  if (repositories.isPending)
    return (
      <div className="grid gap-3" aria-busy="true">
        <span className="sr-only">Loading repositories…</span>
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-7 w-full" />
      </div>
    );
  if (repositories.isError)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 text-xs/relaxed">
        <RequestMessage>{indexErrorMessage(repositories.error)}</RequestMessage>
        <Button
          variant="outline"
          disabled={repositories.isFetching}
          onClick={() => void repositories.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  return <Repositories rows={repositories.data} />;
}

function removalSummary(row: Repository) {
  function count(value: number, label: string) {
    return value ? value + " " + label + (value === 1 ? "" : "s") : "";
  }
  return new Intl.ListFormat("en").format(
    [
      count(row.groups, "profile group"),
      count(row.statements, "statement"),
      count(row.suggestions, "suggestion"),
      count(row.connections, "direct connection"),
      row.hidden ? "the exclusion" : "",
    ].filter(Boolean),
  );
}

function Repositories({ rows }: { rows: Repository[] }) {
  const [review, setReview] = useState<Repository | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const change = useProfileChange();
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: (value: string, { client }) => {
      const parsed = repositoryName.safeParse(value);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      const existing = rows.find((row) => row.name === parsed.data);
      if (existing?.hidden) throw new Error("Restore this repository before adding it.");
      if (existing?.connections) throw new Error("This repository is already in Sources.");
      return saveSource(client, { kind: "repository", value: parsed.data });
    },
    onSuccess: () => setName(""),
    onSettled: () => requestAnimationFrame(() => input.current?.focus()),
  });
  const busy = change.isPending || add.isPending;
  const groups = [
    { title: "Visible", items: rows.filter((row) => !row.hidden) },
    { title: "Hidden", items: rows.filter((row) => row.hidden) },
  ];
  return (
    <section className="min-w-0 text-xs/relaxed" aria-label="GitHub repositories">
      <div className="mb-2 flex items-center gap-1">
        <h4 className="font-medium">
          Repositories <span className="text-muted-foreground tabular-nums">({rows.length})</span>
        </h4>
        <InfoTip label="About repositories">
          Add a repository to Interview sources. Research starts only when you ask. Hide a
          repository to keep it out of Profile and research.
        </InfoTip>
      </div>
      <form
        className="flex items-start gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy && name.trim()) add.mutate(name);
        }}
      >
        <Field invalid={add.isError} className="min-w-0 flex-1 gap-1">
          <FieldLabel className="sr-only">Repository to add</FieldLabel>
          <Input
            ref={input}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="owner/repository"
            value={name}
            onValueChange={(value) => {
              setName(value);
              add.reset();
              change.reset();
            }}
            disabled={busy}
          />
          {add.error && (
            <FieldError>
              <RequestMessage>{add.error.message}</RequestMessage>
            </FieldError>
          )}
        </Field>
        <Button
          type="submit"
          variant="outline"
          data-agent-confirm="Adds this repository to Interview sources."
          disabled={!name.trim() || busy}
        >
          Add
        </Button>
        <output className="sr-only">
          {add.isSuccess && "Repository added to Interview sources."}
        </output>
      </form>
      {change.error && (
        <FieldError>
          <RequestMessage>{change.error.message}</RequestMessage>
        </FieldError>
      )}
      {groups.map(({ title, items }) => (
        <RepositoryGroup
          key={title}
          title={title}
          rows={items}
          busy={busy}
          onToggle={(row) => {
            add.reset();
            change.mutate({
              action: row.hidden ? "restoreRepository" : "hideRepository",
              repository: row.name,
            });
          }}
          onDelete={setReview}
        />
      ))}
      <Dialog
        open={!!review}
        onOpenChange={(open) => {
          if (!open) setReview(null);
        }}
      >
        <DialogContent showCloseButton={false} initialFocus={() => cancel.current}>
          <DialogHeader>
            <DialogTitle wrap="anywhere">Delete {review?.name} from Job Board?</DialogTitle>
            <DialogDescription>
              {review && "This permanently removes " + removalSummary(review) + ". "}
              GitHub and interview history stay intact. Future research can find the repository
              again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose ref={cancel} render={<Button variant="outline" />}>
              Cancel
            </DialogClose>
            <Button
              variant="destructive"
              data-agent-confirm="Permanently removes repository data from Job Board."
              disabled={!review || change.isPending}
              onClick={() => {
                if (!review) return;
                change.mutate(
                  { action: "deleteRepository", repository: review.name, review: review.review },
                  {
                    onSuccess: () => requestAnimationFrame(() => input.current?.focus()),
                  },
                );
                setReview(null);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function RepositoryGroup({
  title,
  rows,
  busy,
  onToggle,
  onDelete,
}: {
  title: string;
  rows: Repository[];
  busy: boolean;
  onToggle: (row: Repository) => void;
  onDelete: (row: Repository) => void;
}) {
  const heading = useId();
  if (!rows.length) return null;
  return (
    <div className="mt-4">
      <h5 id={heading} className="mb-1 font-medium text-muted-foreground">
        {title} <span className="tabular-nums">({rows.length})</span>
      </h5>
      <ul aria-labelledby={heading}>
        {rows.map((row) => {
          const [owner, name] = row.name.split("/");
          const action = row.hidden ? "Restore" : "Hide";
          return (
            <li key={row.name} className="flex min-h-9 min-w-0 items-center gap-2">
              <ExternalLink href={"https://github.com/" + row.name} variant="repository" truncate>
                <span className="text-muted-foreground">{owner}/</span>
                {name}
              </ExternalLink>
              <div className="ms-auto flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={action + " " + row.name}
                  disabled={busy}
                  onClick={() => onToggle(row)}
                >
                  {action}
                </Button>
                <TextTooltip text="Delete from Job Board">
                  <Button
                    type="button"
                    size="icon"
                    variant="destructive"
                    disabled={busy}
                    aria-label={"Delete " + row.name}
                    onClick={() => onDelete(row)}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </Button>
                </TextTooltip>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
