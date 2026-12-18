"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  EyeOffIcon,
  FolderPlusIcon,
  NotebookPenIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UngroupIcon,
} from "lucide-react";
import { useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { Button } from "@/components/ui/button";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyMedia,
} from "@/components/ui/empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import { indexErrorMessage } from "@/features/jobs/api";

import { childrenByParent } from "./tree";
import { activeProfile, repositoryFor } from "./repositories";
import { ProfileDialog, starterSections, type OpenDialog } from "./profile-dialog";
import { profileQuery, useProfileChange } from "./queries";
import type { Profile, Section } from "./schemas";
import {
  AddStatement,
  ProfileMenu,
  RecoverDraft,
  StatementRow,
  type InterviewAction,
} from "./statement";

export function ProfileEditor({ onInterview }: { onInterview: InterviewAction }) {
  const { data: saved, error, refetch } = useQuery(profileQuery);
  const profile = saved && activeProfile(saved);
  const save = useProfileChange();
  const [dialog, setDialog] = useState<Parameters<OpenDialog>[0] | null>(null);
  const [draft, setDraft] = useState("");
  const empty = profile?.sections.length === 0;
  const addSection = () => setDialog({ action: "addSection", title: "" });
  function startSection(title: string) {
    save.mutate(
      { action: "addSection", title },
      {
        onSuccess: (next) => {
          const section = next.sections.find((item) => item.title === title);
          if (section)
            requestAnimationFrame(() => document.getElementById("profile-" + section.id)?.focus());
        },
      },
    );
  }
  return (
    <div className="@container/profile relative flex min-h-0 min-w-0 flex-1 flex-col gap-3 lg:pe-3">
      {profile && (
        <fieldset aria-label="Profile actions" className="flex min-w-0 shrink-0 justify-end p-1">
          <Button onClick={addSection}>
            <PlusIcon aria-hidden="true" data-icon="inline-start" />
            Add section
          </Button>
        </fieldset>
      )}
      <ScrollArea aria-label="Profile sections">
        <div className="min-w-0 space-y-4 p-1 pe-2">
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
              <RequestMessage>{indexErrorMessage(error)}</RequestMessage>
              <Button variant="outline" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          )}
          {!profile && !error && (
            <output className="text-sm text-muted-foreground">Loading profile…</output>
          )}
          {draft && (
            <div role="alert" className="space-y-2 rounded-lg border p-3 text-sm">
              <p>
                Your entry moved or was removed. Copy your unsaved draft before leaving Profile.
              </p>
              <p className="max-h-36 overflow-y-auto overscroll-none whitespace-pre-wrap wrap-anywhere">
                {draft}
              </p>
              <Button variant="outline" onClick={() => setDraft("")}>
                Dismiss draft
              </Button>
            </div>
          )}
          {profile && (
            <RecoverDraft value={setDraft}>
              {empty && !error ? (
                <div className="mx-auto w-full max-w-xl">
                  <Empty size="compact">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <NotebookPenIcon aria-hidden="true" />
                      </EmptyMedia>
                      <EmptyTitle>Start with a section</EmptyTitle>
                      <EmptyDescription>
                        Choose a topic below or add a section of your own.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                  <div className="grid gap-1 @sm/profile:grid-cols-2 @sm/profile:gap-x-5">
                    {starterSections.map(({ title, Icon }) => (
                      <Button
                        key={title}
                        variant="ghost"
                        size="list-row"
                        disabled={save.isPending}
                        onClick={() => startSection(title)}
                      >
                        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        {title}
                        <PlusIcon className="ms-auto text-muted-foreground" aria-hidden="true" />
                      </Button>
                    ))}
                  </div>
                  {save.error && (
                    <p role="alert" className="text-xs text-destructive">
                      <RequestMessage>{save.error.message}</RequestMessage>
                    </p>
                  )}
                </div>
              ) : (
                <div className="divide-y">
                  {profile.sections.map((section) => (
                    <ProfileSection
                      key={section.id}
                      section={section}
                      profile={profile}
                      onDialog={setDialog}
                      onInterview={onInterview}
                    />
                  ))}
                </div>
              )}
              {dialog && (
                <ProfileDialog
                  profile={dialog.action === "removeSection" && saved ? saved : profile}
                  change={dialog}
                  onClose={() => setDialog(null)}
                />
              )}
            </RecoverDraft>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

function ProfileSection({
  profile,
  section,
  onDialog,
  onInterview,
}: {
  profile: Profile;
  section: Section;
  onDialog: OpenDialog;
  onInterview: InterviewAction;
}) {
  const { id, title } = section;
  const save = useProfileChange();
  const groups = profile.groups.filter((group) => group.sectionId === id);
  const rows = profile.statements
    .filter((row) => row.sectionId === id)
    .sort((a, b) => (b.startDate ?? "").localeCompare(a.startDate ?? ""));
  const branches = childrenByParent(rows);
  const index = profile.sections.indexOf(section);
  function statements(groupId: string | null, label: string) {
    return (
      <div className="space-y-1">
        {branches
          .get(null)
          ?.filter((row) => row.groupId === groupId)
          .map((row) => (
            <StatementRow
              key={row.id}
              row={row}
              branches={branches}
              onDialog={onDialog}
              onInterview={onInterview}
            />
          ))}
        <AddStatement sectionId={id} groupId={groupId} label={label} />
      </div>
    );
  }
  return (
    <section
      id={"profile-" + id}
      tabIndex={-1}
      aria-labelledby={"section-" + id}
      className="scroll-mt-4 py-5 first:pt-0 outline-ring focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <div className="mb-2 flex flex-wrap items-center gap-1">
        <h2 id={"section-" + id} className="min-w-0 text-base font-semibold wrap-anywhere">
          {title}
        </h2>
        <ProfileMenu
          id={id}
          label={title}
          onInterview={onInterview}
          organization={
            <>
              <DropdownMenuItem
                disabled={index === 0 || save.isPending}
                onSelect={() =>
                  save.mutate({
                    action: "reorderSection",
                    id,
                    revision: profile.revision,
                    direction: "up",
                  })
                }
              >
                <ArrowUpIcon aria-hidden="true" />
                Move up
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={index === profile.sections.length - 1 || save.isPending}
                onSelect={() =>
                  save.mutate({
                    action: "reorderSection",
                    id,
                    revision: profile.revision,
                    direction: "down",
                  })
                }
              >
                <ArrowDownIcon aria-hidden="true" />
                Move down
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() =>
                  onDialog({
                    action: "removeSection",
                    id,
                    revision: profile.revision,
                    destination: null,
                  })
                }
              >
                <Trash2Icon aria-hidden="true" />
                Remove section
              </DropdownMenuItem>
            </>
          }
        >
          <DropdownMenuItem
            onSelect={() =>
              onDialog({ action: "renameSection", id, revision: section.revision, title })
            }
          >
            <PencilIcon aria-hidden="true" />
            Rename section
          </DropdownMenuItem>
        </ProfileMenu>
        <Button
          className="ms-auto"
          variant="muted-ghost"
          aria-label={"Add group to " + title}
          onClick={() => onDialog({ action: "addGroup", title: "", sectionId: id })}
        >
          <FolderPlusIcon aria-hidden="true" data-icon="inline-start" />
          Add group
        </Button>
      </div>
      {save.error && (
        <p role="alert" className="text-xs text-destructive">
          <RequestMessage>{save.error.message}</RequestMessage>
        </p>
      )}
      {groups.length > 0 && (
        <div className="relative my-4 space-y-4 before:absolute before:inset-y-3.5 before:start-1 before:w-px before:-translate-x-1/2 before:bg-border rtl:before:translate-x-1/2">
          {groups.map((group) => {
            const repository = repositoryFor(group.title);
            return (
              <div
                key={group.id}
                id={"profile-" + group.id}
                tabIndex={-1}
                className="relative scroll-mt-4 ps-5 outline-ring before:absolute before:start-0 before:top-2.5 before:size-2 before:rounded-full before:border before:border-muted-foreground before:bg-background before:ring-2 before:ring-background focus-visible:outline-2"
              >
                <div className="flex items-center gap-1">
                  <h3 className="min-w-0 text-sm font-semibold wrap-anywhere">{group.title}</h3>
                  <ProfileMenu
                    id={group.id}
                    label={group.title}
                    onInterview={onInterview}
                    organization={
                      <>
                        {repository && (
                          <DropdownMenuItem
                            disabled={save.isPending}
                            onSelect={() => save.mutate({ action: "hideRepository", repository })}
                          >
                            <EyeOffIcon aria-hidden="true" />
                            Hide repository
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onSelect={() =>
                            save.mutate({
                              action: "ungroup",
                              id: group.id,
                              revision: group.revision,
                            })
                          }
                        >
                          <UngroupIcon aria-hidden="true" />
                          Ungroup
                        </DropdownMenuItem>
                      </>
                    }
                  >
                    <DropdownMenuItem
                      onSelect={() =>
                        onDialog({
                          action: "renameGroup",
                          id: group.id,
                          revision: group.revision,
                          title: group.title,
                        })
                      }
                    >
                      <PencilIcon aria-hidden="true" />
                      Rename group
                    </DropdownMenuItem>
                  </ProfileMenu>
                </div>
                {statements(group.id, group.title)}
              </div>
            );
          })}
        </div>
      )}
      {statements(null, title)}
    </section>
  );
}
