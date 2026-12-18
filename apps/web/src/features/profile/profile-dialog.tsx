import {
  BriefcaseBusinessIcon,
  ContactRoundIcon,
  FolderKanbanIcon,
  GitPullRequestIcon,
  GraduationCapIcon,
  SlidersHorizontalIcon,
  WrenchIcon,
} from "lucide-react";
import { useRef, useState } from "react";

import { RequestMessage } from "@/components/inline-command";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { branchIds, childrenByParent, statementLabel } from "./tree";
import { useProfileChange } from "./queries";
import { title as titleSchema, type Profile, type ProfileChange } from "./schemas";

export const starterSections = [
  { title: "Personal details", Icon: ContactRoundIcon },
  { title: "Work experience", Icon: BriefcaseBusinessIcon },
  { title: "Projects", Icon: FolderKanbanIcon },
  { title: "GitHub", Icon: GitPullRequestIcon },
  { title: "Education", Icon: GraduationCapIcon },
  { title: "Skills", Icon: WrenchIcon },
  { title: "Preferences", Icon: SlidersHorizontalIcon },
];

type DialogChange = Exclude<
  ProfileChange,
  {
    action:
      | "add"
      | "edit"
      | "reorderSection"
      | "ungroup"
      | "hideRepository"
      | "restoreRepository"
      | "deleteRepository";
  }
>;
export type OpenDialog = (change: DialogChange) => void;
const headings = {
  addSection: "Add section",
  renameSection: "Rename section",
  removeSection: "Remove section",
  addGroup: "Add group",
  renameGroup: "Rename group",
  move: "Move statement",
  delete: "Delete statement",
};

function destinations(profile: Profile, change: DialogChange) {
  if (change.action !== "move" && change.action !== "removeSection") return [];
  const sections = profile.sections.map((section) => ({
    value: section.id,
    label: section.title,
    sectionId: section.id,
    groupId: null,
    parentId: null,
  }));
  if (change.action === "removeSection")
    return sections.filter((section) => section.value !== change.id);
  const excluded = branchIds(profile.statements, change.id);
  const branches = childrenByParent(profile.statements);
  const current = change.parentId ?? change.groupId ?? change.sectionId;
  return sections
    .flatMap((section) => {
      const groups = profile.groups
        .filter((group) => group.sectionId === section.value)
        .map((group) => ({
          ...section,
          value: group.id,
          label: section.label + " / " + group.title,
          groupId: group.id,
        }));
      return [section, ...groups].flatMap((location) => {
        const options: {
          value: string;
          label: string;
          sectionId: string;
          groupId: string | null;
          parentId: string | null;
        }[] = [location];
        const roots =
          branches
            .get(null)
            ?.filter(
              (row) => row.sectionId === location.sectionId && row.groupId === location.groupId,
            ) ?? [];
        const pending = roots.map((row) => ({ row, path: location.label }));
        for (const { row, path } of pending) {
          if (excluded.has(row.id)) continue;
          const label = path + " / " + statementLabel(row);
          options.push({ ...location, value: row.id, label, parentId: row.id });
          for (const child of branches.get(row.id) ?? []) pending.push({ row: child, path: label });
        }
        return options;
      });
    })
    .filter((item) => item.value !== current);
}

function currentEntry(profile: Profile, change: DialogChange) {
  switch (change.action) {
    case "removeSection":
    case "renameSection":
      return profile.sections.find((row) => row.id === change.id);
    case "renameGroup":
      return profile.groups.find((row) => row.id === change.id);
    case "move":
    case "delete":
      return profile.statements.find((row) => row.id === change.id);
    default:
      return undefined;
  }
}

export function ProfileDialog({
  profile,
  change: initial,
  onClose,
}: {
  profile: Profile;
  change: DialogChange;
  onClose: () => void;
}) {
  const save = useProfileChange();
  const [open, setOpen] = useState(true);
  const [change, setChange] = useState(initial);
  const [name, setName] = useState("title" in change ? change.title : "");
  const nameInput = useRef<HTMLInputElement>(null);
  const [submitted, setSubmitted] = useState(false);
  const nameError = submitted && titleSchema.safeParse(name).error?.issues[0]?.message;
  const [selected, setSelected] = useState<string | null>(null);
  const removing = change.action === "removeSection";
  const affected = removing ? profile.statements.filter((row) => row.sectionId === change.id) : [];
  const groups = removing ? profile.groups.filter((group) => group.sectionId === change.id) : [];
  const entry = currentEntry(profile, change);
  const revision = removing ? profile.revision : entry?.revision;
  const stale =
    !save.isPending &&
    !save.isSuccess &&
    "revision" in change &&
    (!entry || change.revision !== revision);
  const section = removing && entry && "title" in entry ? entry : null;
  const populated = affected.length + groups.length > 0;
  const options = destinations(profile, change);
  const chooser = change.action === "move" || (removing && populated && options.length > 0);
  const destination = options.find((option) => option.value === selected);
  const deleting = change.action === "delete" || (removing && (!chooser || selected === "delete"));
  const heading = headings[change.action];
  const nested =
    (change.action === "move" || change.action === "delete") &&
    profile.statements.some((row) => row.parentId === change.id);

  function submit() {
    if (save.isPending || stale) return;
    let input = change;
    if ("title" in change) {
      setSubmitted(true);
      const result = titleSchema.safeParse(name);
      if (!result.success) {
        nameInput.current?.focus();
        return;
      }
      input = { ...change, title: result.data };
    }
    if (change.action === "move") {
      if (!destination) return;
      input = {
        ...change,
        sectionId: destination.sectionId,
        groupId: destination.groupId,
        parentId: destination.parentId,
      };
    }
    if (removing) {
      if (chooser && !destination && selected !== "delete") return;
      input = { ...change, destination: destination?.sectionId ?? null };
    }
    save.mutate(input, { onSuccess: () => setOpen(false) });
  }

  return (
    <Dialog
      open={open}
      dismissible={!save.isPending}
      onOpenChange={setOpen}
      onOpenChangeComplete={(visible) => {
        if (!visible) onClose();
      }}
    >
      <DialogContent
        variant="scrollable"
        initialFocus={deleting ? "content" : "auto"}
        showCloseButton={!save.isPending}
      >
        <DialogHeader>
          <DialogTitle wrap="anywhere">{heading}</DialogTitle>
          {section && (
            <DialogDescription>
              <span className="wrap-anywhere">{section.title}</span> contains {affected.length}{" "}
              {affected.length === 1 ? "statement" : "statements"} and {groups.length}{" "}
              {groups.length === 1 ? "group" : "groups"}.
              {populated &&
                (options.length > 0
                  ? " Move them to another section or delete them together."
                  : " Create another section first to keep its contents.")}
            </DialogDescription>
          )}
          {change.action === "delete" && (
            <DialogDescription>
              This removes the statement from your profile.{" "}
              {nested && "Nested statements move up one level. "}Saved interviews stay available.
            </DialogDescription>
          )}
          {change.action === "move" && nested && (
            <DialogDescription>Nested statements move with this entry.</DialogDescription>
          )}
          {change.action === "addGroup" && (
            <DialogDescription>
              Keep roles at the same employer or work on one project together.
            </DialogDescription>
          )}
        </DialogHeader>
        {populated && (
          <ul className="max-h-44 divide-y overflow-y-auto overscroll-contain rounded-lg border px-3 wrap-anywhere">
            {groups.map((group) => (
              <li key={group.id} className="py-2 font-medium">
                {group.title}
              </li>
            ))}
            {affected.map((row) => (
              <li key={row.id} className="py-2">
                <p className="whitespace-pre-wrap">{row.text}</p>
              </li>
            ))}
          </ul>
        )}
        {change.action === "delete" && (
          <p className="max-h-36 overflow-y-auto overscroll-contain rounded-lg bg-muted/50 p-3 whitespace-pre-wrap wrap-anywhere">
            {entry && "text" in entry && entry.text}
          </p>
        )}
        <form
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {"title" in change && (
            <Field invalid={!!nameError}>
              <FieldLabel>
                {change.action === "addGroup" || change.action === "renameGroup"
                  ? "Group name"
                  : "Section name"}
              </FieldLabel>
              <Input
                ref={nameInput}
                name="title"
                value={name}
                onValueChange={setName}
                maxLength={160}
                disabled={save.isPending}
              />
              <FieldError>{nameError}</FieldError>
            </Field>
          )}
          {change.action === "addSection" && (
            <div className="flex flex-wrap gap-1">
              {starterSections
                .filter(
                  ({ title }) =>
                    !profile.sections.some(
                      (row) => row.title.toLowerCase() === title.toLowerCase(),
                    ),
                )
                .map(({ title, Icon }) => (
                  <Button
                    key={title}
                    type="button"
                    variant="secondary"
                    onClick={() => setName(title)}
                  >
                    <Icon aria-hidden="true" data-icon="inline-start" />
                    {title}
                  </Button>
                ))}
            </div>
          )}
          {chooser && options.length > 0 && (
            <Field>
              <FieldLabel>{removing ? "Contents" : "Move to"}</FieldLabel>
              <Select
                value={selected}
                onValueChange={setSelected}
                disabled={save.isPending}
                items={[
                  ...options,
                  ...(removing ? [{ value: "delete", label: "Delete contents" }] : []),
                ]}
              >
                <SelectTrigger className="w-full">
                  <SelectValue
                    truncate
                    placeholder={removing ? "Choose what to do" : "Choose a destination"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                  {removing && <SelectItem value="delete">Delete contents</SelectItem>}
                </SelectContent>
              </Select>
            </Field>
          )}
          {chooser && options.length === 0 && (
            <p>Create another group or section to move this statement.</p>
          )}
          {stale ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm wrap-anywhere">
                {!entry
                  ? "This entry is no longer in your profile."
                  : removing
                    ? "The profile changed. Review the updated contents before continuing."
                    : "This entry changed. Review the saved version before continuing."}
              </p>
              {entry && !removing && change.action !== "delete" && (
                <p className="max-h-36 overflow-y-auto overscroll-contain wrap-anywhere">
                  {"text" in entry ? entry.text : entry.title}
                </p>
              )}
              {entry && revision !== undefined && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    if (!("revision" in change)) return;
                    save.reset();
                    setChange(
                      change.action === "move" && "text" in entry
                        ? {
                            ...change,
                            revision,
                            sectionId: entry.sectionId,
                            groupId: entry.groupId,
                            parentId: entry.parentId,
                          }
                        : { ...change, revision },
                    );
                  }}
                >
                  Use latest version
                </Button>
              )}
            </div>
          ) : (
            save.error && (
              <p role="alert" className="text-destructive">
                <RequestMessage>{save.error.message}</RequestMessage>
              </p>
            )
          )}
          <DialogFooter>
            <Button
              type="submit"
              variant={deleting ? "destructive" : "default"}
              disabled={
                save.isPending || stale || (chooser && !destination && selected !== "delete")
              }
              data-agent-confirm={
                deleting ? "Removes this information from your profile" : undefined
              }
            >
              {save.isPending
                ? "Saving…"
                : deleting
                  ? "Delete permanently"
                  : change.action === "move"
                    ? "Move"
                    : removing
                      ? "Move contents"
                      : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
