import { useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRightIcon,
  CalendarDaysIcon,
  CheckIcon,
  LoaderCircleIcon,
  EllipsisIcon,
  MessageSquarePlusIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";

import { RequestMessage } from "@/components/inline-command";
import { useDateFormat } from "@/components/local-date-text";
import { calendarDate } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { TextTooltip } from "@/components/ui/tooltip";
import { Textarea } from "@/components/ui/textarea";

import { ProfileDatePicker } from "./profile-date-picker";
import { statementLabel } from "./tree";
import type { OpenDialog } from "./profile-dialog";
import { profileQuery, useProfileChange } from "./queries";
import { statementFormSchema, type Statement } from "./schemas";

export type InterviewAction = (target: { id: string; label: string } | null) => void;

export function ProfileMenu({
  id,
  label,
  children,
  onInterview,
  ref,
  organization,
}: {
  id: string;
  label: string;
  children: ReactNode;
  onInterview: InterviewAction;
  ref?: Ref<HTMLButtonElement>;
  organization: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button ref={ref} variant="muted-ghost" size="icon" aria-label={"Actions for " + label} />
        }
      >
        <EllipsisIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {children}
        <DropdownMenuItem onSelect={() => onInterview({ id, label })}>
          <MessageSquarePlusIcon aria-hidden="true" />
          Add context
        </DropdownMenuItem>
        {organization}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type Part = "text" | "dates";
type Editing =
  | { kind: "edit"; row: Statement; current: Statement; part: Part }
  | { kind: "add"; sectionId: string; groupId: string | null; parentId?: string };

export const RecoverDraft = createContext<((draft: string) => void) | null>(null);

function StatementForm({
  editing,
  onDismiss,
  onSave,
}: {
  editing: Editing;
  onDismiss: (returnFocus: boolean) => void;
  onSave: (revision: number) => void;
}) {
  const initial = editing.kind === "edit" ? editing.row : null;
  const conflict =
    editing.kind === "edit" && editing.current.revision !== editing.row.revision
      ? editing.current
      : null;
  const part = editing.kind === "edit" ? editing.part : "text";
  const owner = useRef<HTMLFormElement>(null);
  const save = useProfileChange();
  const client = useQueryClient();
  const recover = useContext(RecoverDraft);
  const { sectionId, groupId, parentId } = editing.kind === "edit" ? editing.row : editing;
  const id = initial?.id;
  const form = useForm({
    defaultValues: {
      startDate: initial?.startDate ?? "",
      endDate: initial?.endDate ?? "",
      text: initial?.text ?? "",
    },
    validators: { onSubmit: statementFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      const name = (["startDate", "endDate", "text"] as const).find(
        (key) => formApi.getFieldMeta(key)?.isValid === false,
      );
      const input = name && owner.current?.elements.namedItem(name);
      if (input instanceof HTMLElement) input.focus();
    },
    onSubmit: ({ value }) => {
      const fields = statementFormSchema.parse(value);
      if (editing.kind === "edit") {
        const { current } = editing;
        // A conflict may include changes to fields outside this editor.
        if (part === "dates") fields.text = current.text;
        else {
          fields.startDate = current.startDate;
          fields.endDate = current.endDate;
        }
        if (
          fields.text === current.text &&
          fields.startDate === current.startDate &&
          fields.endDate === current.endDate
        ) {
          onDismiss(true);
          return;
        }
      }
      const change =
        editing.kind === "edit"
          ? {
              action: "edit" as const,
              id: editing.row.id,
              revision: editing.current.revision,
              ...fields,
            }
          : {
              action: "add" as const,
              sectionId: editing.sectionId,
              groupId: editing.groupId,
              parentId: editing.parentId ?? null,
              ...fields,
            };
      save.mutate(change, { onSuccess: (profile) => onSave(profile.revision) });
    },
  });
  useEffect(() => {
    const name = part === "dates" ? "startDate" : "text";
    const field = owner.current?.elements.namedItem(name);
    if (field instanceof HTMLElement) field.focus();
  }, [part]);
  useEffect(() => {
    // A concurrent move or deletion can unmount this editor before the save error is shown.
    return () => {
      if (!recover || !form.state.isDirty) return;
      const current = client.getQueryData(profileQuery.queryKey);
      if (!current) return;
      const stillHere = id
        ? current.statements.some(
            (row) =>
              row.id === id &&
              row.sectionId === sectionId &&
              row.groupId === groupId &&
              row.parentId === parentId,
          )
        : parentId
          ? current.statements.some(
              (row) =>
                row.id === parentId && row.groupId === groupId && row.sectionId === sectionId,
            )
          : groupId
            ? current.groups.some((group) => group.id === groupId && group.sectionId === sectionId)
            : current.sections.some((section) => section.id === sectionId);
      if (!stillHere) {
        const { startDate, endDate, text } = form.state.values;
        recover([startDate, endDate, text].filter(Boolean).join("\n"));
      }
    };
  }, [client, form, groupId, id, parentId, recover, sectionId]);
  useEffect(() => {
    // Pressing a non-focusable area outside the editor does not always dispatch blur.
    function outside(event: PointerEvent | FocusEvent) {
      if (!save.isPending && event.target instanceof Node && !owner.current?.contains(event.target))
        onDismiss(false);
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [save.isPending, onDismiss]);

  function dismiss(event: KeyboardEvent) {
    if (event.key === "Escape" && !save.isPending) {
      event.preventDefault();
      onDismiss(true);
    }
  }

  return (
    <form
      ref={owner}
      aria-label={!initial ? "Add statement" : part === "dates" ? "Edit dates" : "Edit statement"}
      className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!save.isPending) void form.handleSubmit();
      }}
    >
      <div className="grid min-w-0 gap-2">
        {part === "dates" && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2">
            {(["startDate", "endDate"] as const).map((name) => (
              <form.Field key={name} name={name}>
                {(field) => (
                  <ProfileDatePicker
                    name={name}
                    value={field.state.value}
                    onChange={field.handleChange}
                    disabled={save.isPending}
                    error={field.state.meta.errors[0]?.message}
                    onKeyDown={dismiss}
                  />
                )}
              </form.Field>
            ))}
          </div>
        )}
        {part === "text" && (
          <form.Field name="text">
            {(field) => (
              <Field invalid={!field.state.meta.isValid} className="min-w-0">
                <FieldLabel className="sr-only">Statement</FieldLabel>
                <Textarea
                  name="text"
                  variant="inline"
                  rows={1}
                  onKeyDown={dismiss}
                  readOnly={save.isPending}
                  value={field.state.value}
                  onValueChange={field.handleChange}
                  placeholder="Enter a statement"
                  maxLength={10000}
                />
                <FieldError errors={field.state.meta.errors} />
              </Field>
            )}
          </form.Field>
        )}
      </div>
      <div className={part === "dates" ? "mt-5 flex items-center" : "flex items-center gap-1"}>
        <TextTooltip text={conflict ? "Replace saved statement" : "Save"}>
          <Button
            type="submit"
            size="icon"
            aria-label={save.isPending ? "Saving…" : conflict ? "Replace saved statement" : "Save"}
            disabled={save.isPending}
            onKeyDown={dismiss}
          >
            {save.isPending ? (
              <LoaderCircleIcon aria-hidden="true" className="motion-safe:animate-spin" />
            ) : (
              <CheckIcon aria-hidden="true" />
            )}
          </Button>
        </TextTooltip>
      </div>
      {conflict && !save.isPending && (
        <div
          role="alert"
          className="col-span-full space-y-1 rounded-md bg-muted p-2 text-xs/relaxed wrap-anywhere"
        >
          <p className="font-medium">The saved statement changed while you were editing.</p>
          <p>{[conflict.startDate, conflict.endDate, conflict.text].filter(Boolean).join(" · ")}</p>
          <p>Press Escape to keep this version or replace it with your draft.</p>
        </div>
      )}
      {save.error &&
        (!conflict ||
          (save.variables.action === "edit" && save.variables.revision === conflict.revision)) && (
          <p role="alert" className="col-span-full text-xs text-destructive">
            <RequestMessage>{save.error.message}</RequestMessage>
          </p>
        )}
    </form>
  );
}

export function AddStatement({
  sectionId,
  groupId,
  label,
}: {
  sectionId: string;
  groupId: string | null;
  label: string;
}) {
  const [adding, setAdding] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function close(returnFocus: boolean) {
    setAdding(false);
    if (returnFocus) requestAnimationFrame(() => trigger.current?.focus());
  }
  if (adding)
    return (
      <StatementForm
        editing={{ kind: "add", sectionId, groupId }}
        onDismiss={close}
        onSave={() => close(true)}
      />
    );
  return (
    <Button
      ref={trigger}
      variant="muted-ghost"
      aria-label={"Add statement to " + label}
      onClick={() => setAdding(true)}
    >
      <PlusIcon aria-hidden="true" data-icon="inline-start" />
      Add statement
    </Button>
  );
}

export function StatementRow({
  row,
  branches,
  depth = 0,
  onDialog,
  onInterview,
}: {
  row: Statement;
  branches: Map<string | null, Statement[]>;
  depth?: number;
  onDialog: OpenDialog;
  onInterview: InterviewAction;
}) {
  const [editing, setEditing] = useState<{ row: Statement; part: Part } | null>(null);
  const [adding, setAdding] = useState(false);
  const children = branches.get(row.id);
  const menuButton = useRef<HTMLButtonElement>(null);
  function closeAdd(returnFocus: boolean) {
    setAdding(false);
    if (returnFocus) requestAnimationFrame(() => menuButton.current?.focus());
  }
  const [undo, setUndo] = useState<{ previous: Statement; revision: number } | null>(null);
  const [message, setMessage] = useState("");
  const restore = useProfileChange();
  const datesButton = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const label = statementLabel(row);
  const { id, revision } = row;
  const available = undo?.revision === revision ? undo.previous : null;

  function close(returnFocus: boolean) {
    setEditing(null);
    if (!returnFocus) return;
    requestAnimationFrame(() => {
      const calendar = editing?.part === "dates" && datesButton.current;
      (calendar || menuButton.current)?.focus();
    });
  }

  function feedback(description: string) {
    setMessage(description);
    close(true);
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      content.current?.animate?.([{ opacity: 0.65 }, { opacity: 1 }], {
        duration: 150,
        easing: "ease-out",
      });
    }
  }

  function undoEdit(previous: Statement) {
    const { text, startDate, endDate } = previous;
    restore.mutate(
      { action: "edit", id, revision, text, startDate, endDate },
      {
        onSuccess: () => {
          setUndo(null);
          feedback("Previous statement restored.");
        },
      },
    );
  }

  function edit(part: Part) {
    restore.reset();
    setMessage("");
    setEditing({ row, part });
  }
  const format = useDateFormat() ?? "system";
  const period = [row.startDate, row.endDate]
    .flatMap((date) => (date ? [calendarDate(date, format)] : []))
    .join(" – ");
  const editor = editing && (
    <StatementForm
      editing={{ kind: "edit", ...editing, current: row }}
      onDismiss={close}
      onSave={(saved) => {
        setUndo({ previous: row, revision: saved });
        feedback("Statement saved.");
      }}
    />
  );
  const actions = !editing && (
    <>
      <ProfileMenu
        ref={menuButton}
        id={id}
        label={label}
        onInterview={onInterview}
        organization={
          <>
            <DropdownMenuItem
              onSelect={() =>
                onDialog({
                  action: "move",
                  id,
                  revision,
                  sectionId: row.sectionId,
                  groupId: row.groupId,
                  parentId: row.parentId,
                })
              }
            >
              <ArrowUpRightIcon aria-hidden="true" />
              Move
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => onDialog({ action: "delete", id, revision })}
            >
              <Trash2Icon aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </>
        }
      >
        <DropdownMenuItem disabled={restore.isPending} onSelect={() => edit("text")}>
          <PencilIcon aria-hidden="true" />
          Edit statement
        </DropdownMenuItem>
        <DropdownMenuItem disabled={restore.isPending} onSelect={() => edit("dates")}>
          <CalendarDaysIcon aria-hidden="true" />
          {period ? "Edit dates" : "Add dates"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setAdding(true)}>
          <PlusIcon aria-hidden="true" />
          Add statement
        </DropdownMenuItem>
      </ProfileMenu>
      {available && (
        <Button variant="ghost" disabled={restore.isPending} onClick={() => undoEdit(available)}>
          <Undo2Icon data-icon="inline-start" aria-hidden="true" />
          Undo
        </Button>
      )}
    </>
  );
  return (
    <article
      id={"profile-" + id}
      tabIndex={-1}
      aria-label={label}
      className="flex min-w-0 scroll-mt-4 flex-col gap-1 rounded-lg outline-ring focus-visible:outline-2"
    >
      <div
        ref={content}
        className="min-w-0 rounded-lg p-1.5 hover:bg-muted/40 focus-within:bg-muted/40 motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out"
      >
        {editing?.part === "text" ? (
          editor
        ) : (
          <div className="flex min-w-0 items-start gap-1">
            <p className="min-h-7 min-w-0 px-1 py-0.5 text-sm/relaxed whitespace-pre-wrap wrap-anywhere">
              {row.text}
            </p>
            {actions}
          </div>
        )}
        {editing?.part === "dates"
          ? editor
          : period && (
              <div className="flex min-h-7 items-center gap-1 ps-1">
                <span className="text-xs text-muted-foreground-strong tabular-nums">{period}</span>
                {!editing && (
                  <TextTooltip text="Edit dates" side="right">
                    <Button
                      ref={datesButton}
                      size="icon"
                      variant="muted-ghost"
                      aria-label={"Edit dates for " + label}
                      disabled={restore.isPending}
                      onClick={() => edit("dates")}
                    >
                      <CalendarDaysIcon aria-hidden="true" />
                    </Button>
                  </TextTooltip>
                )}
              </div>
            )}
        {restore.error && (
          <p role="alert" className="w-full text-xs text-destructive">
            <RequestMessage>{restore.error.message}</RequestMessage>
          </p>
        )}
      </div>
      <output className="sr-only">{message}</output>
      {(children || adding) && (
        <div
          className={
            depth < 3
              ? "ms-2 min-w-0 space-y-1 border-s ps-2 @sm/profile:ps-3"
              : "min-w-0 space-y-1"
          }
        >
          {children?.map((child) => (
            <StatementRow
              key={child.id}
              row={child}
              depth={depth + 1}
              branches={branches}
              onDialog={onDialog}
              onInterview={onInterview}
            />
          ))}
          {adding && (
            <div className="p-1.5">
              <StatementForm
                editing={{
                  kind: "add",
                  parentId: id,
                  groupId: row.groupId,
                  sectionId: row.sectionId,
                }}
                onDismiss={closeAdd}
                onSave={() => closeAdd(true)}
              />
            </div>
          )}
        </div>
      )}
    </article>
  );
}
