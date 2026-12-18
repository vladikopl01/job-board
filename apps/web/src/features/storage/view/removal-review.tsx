import { useRef, useState, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { measure, size, type Removable, type StorageItem } from "./storage";

const descriptions = {
  interviews:
    "This permanently deletes the selected conversations, messages and interview progress from this workspace. Saved profile statements and original files stay intact. Provider records and Codex diagnostics are separate.",
  uploads:
    "This permanently deletes the selected original files from this workspace. Saved profile statements and interviews stay intact.",
  cache:
    "The app can rebuild these temporary files. Original uploads, interviews, profile data, indexed jobs, read status and refresh history stay intact.",
};

function selectionLabel(category: Removable, count: number) {
  const noun =
    category === "interviews" ? "interview" : category === "uploads" ? "upload" : "cached file";
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function RemovalReview({
  category,
  selected,
  disabled,
  onConfirm,
  returnTo,
}: {
  category: Removable;
  selected: StorageItem[];
  disabled: boolean;
  onConfirm: (ids: string[]) => void;
  returnTo: RefObject<HTMLElement | null>;
}) {
  const [review, setReview] = useState<StorageItem[]>([]);
  const cancel = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  const cache = category === "cache";
  const action = cache ? "Clear" : "Delete";
  const label = selectionLabel(category, review.length);
  return (
    <Dialog
      onOpenChange={(open, details) => {
        if (open) {
          confirmed.current = false;
          setReview(selected);
        } else if (details.returnValue === "confirm" && review.length && !disabled) {
          confirmed.current = true;
          onConfirm(review.map((item) => item.id));
        }
      }}
    >
      <DialogTrigger
        ref={trigger}
        disabled={disabled || !selected.length}
        render={<Button variant={cache ? "outline" : "destructive"} />}
      >
        {cache ? "Clear cache" : "Review deletion"}
      </DialogTrigger>
      <DialogContent
        variant="scrollable"
        initialFocus={() => cancel.current}
        finalFocus={() => (confirmed.current ? returnTo.current : trigger.current)}
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>
            {action} {label}?
          </DialogTitle>
          <DialogDescription>{descriptions[category]}</DialogDescription>
        </DialogHeader>
        <ul
          aria-label="Selected items"
          className="max-h-48 divide-y overflow-y-auto overscroll-none rounded-lg border px-3"
        >
          {review.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2"
            >
              <span className="min-w-0 flex-1 basis-36 wrap-anywhere">{item.label}</span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {size(measure([item]))}
              </span>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap justify-between gap-2 font-medium tabular-nums">
          Estimated size
          <span>{size(measure(review))}</span>
        </p>
        <DialogFooter>
          <DialogClose ref={cancel} render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <DialogClose
            value="confirm"
            disabled={disabled || !review.length}
            data-agent-confirm={`${action} ${label} from this workspace`}
            render={<Button variant={cache ? "default" : "destructive"} />}
          >
            {cache ? "Clear selected files" : "Delete permanently"}
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
