import { cleanBoardUrl, companyNameFromSlug, identifyBoardUrl } from "@job-board/job-boards";
import { useForm, useStore } from "@tanstack/react-form";
import { useId, useRef, type ComponentProps, type ReactNode } from "react";
import { z } from "zod";

import { RequestMessage } from "@/components/inline-command";
import { InfoTip } from "@/components/info-tip";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import { BoardApiError, boardErrorMessage, boardFieldErrors } from "./api";
import { useBoardNameSuggestion, useCreateBoard, useUpdateBoard } from "./queries";
import { boardCreateSchema, boardDisplayNameSchema, type Board } from "./schemas";

const addBoardFormSchema = boardCreateSchema.extend({
  displayName: z
    .string()
    .trim()
    .pipe(boardDisplayNameSchema.or(z.literal(""))),
});

type ExistingBoard = { id: string; archived: boolean };

const boardUrlHelp =
  "Supports Ashby and Lever, including Lever EU. Use a company board root, such as jobs.ashbyhq.com/ramp.";

type BoardFormProps = {
  mode:
    | { kind: "add"; onLocate: (board: ExistingBoard) => void }
    | { kind: "update"; board: Board };
  onSaved: (board: Board, action: "saved" | "restored" | "updated") => void;
};

export function BoardFormDialog({
  children,
  finalFocus = "trigger",
  mode,
  onSaved,
  onOpenChangeComplete,
  ...dialog
}: BoardFormProps &
  Pick<ComponentProps<typeof Dialog>, "open" | "onOpenChange" | "onOpenChangeComplete"> &
  Pick<ComponentProps<typeof DialogContent>, "finalFocus"> & { children?: ReactNode }) {
  const urlId = useId();
  const editing = mode.kind === "update";
  const create = useCreateBoard();
  const update = useUpdateBoard();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      {...dialog}
      dismissible={!pending}
      onOpenChangeComplete={(next) => {
        if (!next) {
          create.reset();
          update.reset();
        }
        onOpenChangeComplete?.(next);
      }}
    >
      {children}
      <DialogContent
        variant="scrollable"
        showCloseButton={!pending}
        initialFocus={() => document.getElementById(urlId)}
        finalFocus={finalFocus}
      >
        <DialogHeader>
          <DialogTitle>{editing ? "Update board" : "Add a company board"}</DialogTitle>
          <DialogDescription className="sr-only">
            {editing
              ? "Edit the company name and board URL."
              : "Paste an Ashby or Lever board URL and optionally choose a company name."}
          </DialogDescription>
        </DialogHeader>
        <BoardForm mode={mode} onSaved={onSaved} urlId={urlId} create={create} update={update} />
      </DialogContent>
    </Dialog>
  );
}

function BoardForm({
  mode,
  urlId,
  onSaved,
  create,
  update,
}: BoardFormProps & {
  urlId: string;
  create: ReturnType<typeof useCreateBoard>;
  update: ReturnType<typeof useUpdateBoard>;
}) {
  const nameFieldId = useId();
  const editing = mode.kind === "update";
  const urlInput = useRef<HTMLInputElement>(null);
  const companyInput = useRef<HTMLInputElement>(null);
  const pending = create.isPending || update.isPending;
  const save = editing ? update : create;
  const errors = boardFieldErrors(save.error);
  const duplicate =
    create.error instanceof BoardApiError && create.error.detail.code === "DUPLICATE_BOARD"
      ? create.error.detail.existingBoard
      : null;

  const form = useForm({
    defaultValues: editing
      ? { displayName: mode.board.displayName, url: mode.board.canonicalUrl }
      : { displayName: "", url: "" },
    validators: { onSubmit: editing ? boardCreateSchema : addBoardFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      const input = formApi.getFieldMeta("url")?.isValid === false ? urlInput : companyInput;
      input.current?.focus();
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        const input = boardCreateSchema.parse({
          ...value,
          displayName: value.displayName.trim() || suggestedName,
        });
        const board = editing
          ? await update.mutateAsync({ id: mode.board.id, input })
          : await create.mutateAsync(input);
        formApi.reset();
        onSaved(board, editing ? "updated" : "saved");
      } catch {
        // Mutation feedback below retains the entered values for correction or retry.
      }
    },
  });

  const url = useStore(form.store, (state) => state.values.url);
  const identified = identifyBoardUrl(url);
  const canonicalUrl = identified.success ? identified.source.canonicalUrl : "";
  const sourceChanged =
    editing && Boolean(canonicalUrl) && canonicalUrl !== mode.board.canonicalUrl;
  const suggestion = useBoardNameSuggestion({
    canonicalUrl: editing ? "" : canonicalUrl,
    enabled: !pending,
  });
  const suggestedName =
    !editing && identified.success
      ? (suggestion.data?.displayName ?? companyNameFromSlug(identified.source))
      : "";

  async function restoreDuplicate(board: ExistingBoard) {
    try {
      const restored = await update.mutateAsync({ id: board.id, input: { archived: false } });
      create.reset();
      form.reset();
      onSaved(restored, "restored");
    } catch {
      // Restoration remains an explicit action and can be retried below.
    }
  }

  return (
    <form
      aria-label={editing ? "Update board" : "Add a company board"}
      aria-busy={pending}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) void form.handleSubmit();
      }}
    >
      <FieldGroup>
        <form.Field name="url">
          {(field) => {
            const invalid = !field.state.meta.isValid || Boolean(errors?.url?.length);
            return (
              <Field invalid={invalid} disabled={pending}>
                <div className="flex items-center gap-1">
                  <FieldLabel htmlFor={urlId}>Board URL</FieldLabel>
                  <InfoTip label="About board URLs">
                    {editing
                      ? boardUrlHelp
                      : `${boardUrlHelp} Adding a board saves it locally and starts indexing its jobs. If you’re offline, you can retry indexing later.`}
                  </InfoTip>
                </div>
                <Input
                  id={urlId}
                  ref={urlInput}
                  name={field.name}
                  type="url"
                  inputMode="url"
                  autoComplete="url"
                  spellCheck={false}
                  maxLength={2048}
                  placeholder="https://jobs.ashbyhq.com/ramp"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    create.reset();
                    update.reset();
                    field.handleChange(event.target.value);
                  }}
                  onPaste={(event) => {
                    const input = event.currentTarget;
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? input.value.length;
                    const pastedValue =
                      input.value.slice(0, start) +
                      event.clipboardData.getData("text/plain") +
                      input.value.slice(end);
                    const cleanedValue = cleanBoardUrl(pastedValue);
                    if (cleanedValue === pastedValue) return;

                    event.preventDefault();
                    create.reset();
                    update.reset();
                    field.handleChange(cleanedValue);
                  }}
                  disabled={pending}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? `${urlId}-errors` : undefined}
                />
                <FieldError id={`${urlId}-errors`} errors={field.state.meta.errors}>
                  {errors?.url?.join(" ")}
                </FieldError>
              </Field>
            );
          }}
        </form.Field>
        <form.Field name="displayName">
          {(field) => {
            const invalid = !field.state.meta.isValid || Boolean(errors?.displayName?.length);
            return (
              <Field invalid={invalid} disabled={pending}>
                <div className="flex items-center gap-1">
                  <FieldLabel htmlFor={nameFieldId}>
                    {editing ? "Company name" : "Company name (optional)"}
                  </FieldLabel>
                  {editing ? null : (
                    <InfoTip label="About company names">
                      Leave blank to use the suggested name, or enter your own. Suggestions use page
                      details when available and the URL when offline. You can save while the lookup
                      is running.
                    </InfoTip>
                  )}
                  {suggestion.isFetching ? <Spinner /> : null}
                  <output className="sr-only" aria-live="polite">
                    {suggestion.isFetching ? "Looking up the company name…" : ""}
                  </output>
                </div>
                <Input
                  id={nameFieldId}
                  ref={companyInput}
                  name={field.name}
                  autoComplete="organization"
                  maxLength={120}
                  placeholder={suggestedName || "e.g. Ramp"}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    create.reset();
                    update.reset();
                    field.handleChange(event.target.value);
                  }}
                  disabled={pending}
                  aria-invalid={invalid}
                  aria-describedby={invalid ? `${nameFieldId}-errors` : undefined}
                />
                <FieldError id={`${nameFieldId}-errors`} errors={field.state.meta.errors}>
                  {errors?.displayName?.join(" ")}
                </FieldError>
              </Field>
            );
          }}
        </form.Field>
        {sourceChanged ? (
          <p className="text-sm text-muted-foreground">
            The previous source and its postings move to Archived. Indexing starts from the new URL.
          </p>
        ) : null}
        {save.isError ? (
          <Alert
            variant="destructive"
            size="comfortable"
            className="flex flex-wrap items-center gap-3"
          >
            <AlertDescription className="min-w-0 flex-1 basis-48">
              <RequestMessage>{boardErrorMessage(save.error)}</RequestMessage>
            </AlertDescription>
            {mode.kind === "add" && duplicate ? (
              <div className="flex max-w-full flex-wrap gap-2 text-foreground">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => mode.onLocate(duplicate)}
                >
                  {duplicate.archived ? "View archived board" : "View existing board"}
                </Button>
                {duplicate.archived ? (
                  <Button
                    type="button"
                    disabled={pending}
                    onClick={() => void restoreDuplicate(duplicate)}
                  >
                    {update.isPending ? "Restoring…" : "Restore board"}
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Alert>
        ) : null}
        {!editing && update.isError ? (
          <Alert variant="destructive" size="comfortable">
            <AlertDescription>
              <RequestMessage>{boardErrorMessage(update.error)}</RequestMessage>
            </AlertDescription>
          </Alert>
        ) : null}
        <Button type="submit" disabled={pending} className="self-start">
          {save.isPending ? "Saving…" : editing ? "Save changes" : "Save board"}
        </Button>
      </FieldGroup>
    </form>
  );
}
