"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ArrowRightIcon, Maximize2Icon, XIcon } from "lucide-react";
import { animate } from "motion/mini";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { TextTooltip } from "@/components/ui/tooltip";
import { JobDetailsClient } from "./job-details-client";
import { JobVisitProvider } from "./job-visit-provider";
import { jobDetailQuery } from "./queries";
import type { JobListItem } from "./schemas";

const stageDelays = new Map([
  ["heading", 0],
  ["facts", 0.04],
  ["description", 0.08],
]);

export function JobReader({
  id,
  jobs,
  collection,
  onOpen,
  onClose,
}: {
  id: string;
  jobs: JobListItem[];
  collection: string;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  // Open on the next frame so the mounted Sheet can transition from closed.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const index = jobs.findIndex((job) => job.id === id);
  const previous = jobs[index - 1];
  const next = index < 0 ? undefined : jobs[index + 1];
  function prefetch(job: JobListItem | undefined) {
    if (job) void client.prefetchQuery(jobDetailQuery(job.id));
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        data-job-reader
        aria-label="Posting reader"
        showCloseButton={false}
        size="wide"
        initialFocus={() => document.getElementById("reader-close")}
        finalFocus="none"
      >
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b p-3 sm:px-5">
          <SheetTitle className="sr-only">Posting reader</SheetTitle>
          <SheetDescription className="sr-only">
            Review jobs from {collection}. Close to return to your collection.
          </SheetDescription>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Posting navigation">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Previous posting"
              disabled={!previous}
              onFocus={() => prefetch(previous)}
              onPointerEnter={() => prefetch(previous)}
              onClick={() => previous && onOpen(previous.id)}
            >
              <ArrowLeftIcon aria-hidden="true" data-icon="inline-start" />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-label="Next posting"
              disabled={!next}
              onFocus={() => prefetch(next)}
              onPointerEnter={() => prefetch(next)}
              onClick={() => next && onOpen(next.id)}
            >
              Next
              <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
            </Button>
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <TextTooltip text="Expand posting">
              <Link
                href={`/jobs/${id}`}
                className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                aria-label="Expand posting"
              >
                <Maximize2Icon aria-hidden="true" />
              </Link>
            </TextTooltip>
            <Button
              id="reader-close"
              variant="ghost"
              size="icon-sm"
              aria-label={`Close reader and return to ${collection}`}
              onClick={onClose}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
        <JobReaderContent id={id} />
      </SheetContent>
    </Sheet>
  );
}

function JobReaderContent({ id }: { id: string }) {
  const content = useRef<HTMLDivElement>(null);
  const openingPosting = useRef<string | null>(id);

  useLayoutEffect(() => {
    // Keep the entrance tied to this opening, even when navigation returns to the first posting.
    if (openingPosting.current !== id) {
      openingPosting.current = null;
      return;
    }
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const keyframes = reduced
      ? { opacity: [0, 1] }
      : { opacity: [0, 1], transform: ["translateY(8px)", "none"] };
    const stages = Array.from(
      content.current?.querySelectorAll<HTMLElement>("[data-reader-stage]") ?? [],
    );
    const cleanups = stages
      .filter(
        (stage) => typeof stage.animate === "function" && !stage.contains(document.activeElement),
      )
      .map((stage) => {
        const delay = stageDelays.get(stage.dataset.readerStage ?? "") ?? 0;
        const animation = animate(stage, keyframes, {
          delay: reduced ? 0 : delay,
          duration: reduced ? 0.12 : 0.18,
          ease: [0.23, 1, 0.32, 1],
        });
        const showFocusedStage = () => animation.cancel();
        stage.addEventListener("focusin", showFocusedStage, { once: true });
        return () => {
          stage.removeEventListener("focusin", showFocusedStage);
          animation.cancel();
        };
      });
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [id]);

  return (
    <div
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
      key={id}
      ref={content}
    >
      <JobVisitProvider postingId={id}>
        <JobDetailsClient id={id} presentation="reader" />
      </JobVisitProvider>
    </div>
  );
}
